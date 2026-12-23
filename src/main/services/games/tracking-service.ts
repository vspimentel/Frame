import { execFile } from "node:child_process";
import * as fs from "node:fs";
import * as path from "node:path";
import { Client } from "basic-ftp";
import { eq } from "drizzle-orm";
import { Game } from "../../database/schema";
import { getGame, getGames, updateGame } from "../../database/services/game-db-service";
import { saveActivity } from "../../database/services/activity-db-service";
import { TrackingActive, TrackingEvent, TrackingGame, TrackingOptions, TrackingProcess, TrackingService, TrackingSettings } from "../../types/tracking";
import { getConfig } from "../config-service";

const MISSES_TO_END = 2;
const MIN_SECONDS = 60;
const STALE_MS = 3 * 60_000;
const DEFAULT_POLL = { ps3: 10, ps4: 10, pc: 5 } as const;
const DEFAULT_EMULATORS: Record<string, RegExp> = { PS2: /^pcsx2/i, PS1: /^duckstation/i };

const hostOf = (address: string) => address.trim().replace(/^[a-z]+:\/\//i, "").replace(/\/+$/, "");
const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function emulatorsFrom(settings: TrackingSettings): Record<string, RegExp> {
    const exe = settings.ps2EmuPath?.trim();
    if (!exe || !/\.exe$/i.test(exe)) return DEFAULT_EMULATORS;
    return { ...DEFAULT_EMULATORS, PS2: new RegExp(`^${escapeRegExp(path.win32.basename(exe))}$`, "i") };
}

const winPath = (p: string) => path.win32.normalize(p).toLowerCase();

const words = (s: string) =>
    s.toLowerCase()
        .normalize("NFKD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^\p{L}\p{N}]+/gu, " ")
        .trim();

async function detectPs3(address: string, games: TrackingGame[]): Promise<Set<number>> {
    const ip = hostOf(address);
    if (!ip) return new Set();
    try {
        const res = await fetch(`http://${ip}/cpursx.ps3`, { signal: AbortSignal.timeout(4000) });
        const code = /<a\b[^>]*>\s*([A-Z]{4}\d{5})\s*<\/a>/.exec(await res.text())?.[1];
        const hits = games.filter((g) => code && g.platform === "PS3" && g.trackingTarget?.trim().toUpperCase() === code);
        return new Set(hits.map((g) => g.id));
    } catch {
        return new Set();
    }
}

async function detectPs4(address: string, games: TrackingGame[]): Promise<Set<number>> {
    const host = hostOf(address).split(":")[0] ?? "";
    if (!host) return new Set();
    const ftp = new Client(8000);
    try {
        await ftp.access({ host, port: 2121, user: "anonymous", password: "guest", secure: false });
        const entries = await ftp.list("/mnt/sandbox");
        const ids = new Set(entries.map((e) => /^([A-Z0-9]{4}\d{5})(?:_\d+)?$/i.exec(e.name)?.[1]?.toUpperCase()));
        const hits = games.filter((g) => g.platform === "PS4" && ids.has(g.trackingTarget?.trim().toUpperCase()));
        return new Set(hits.map((g) => g.id));
    } catch {
        return new Set();
    } finally {
        ftp.close();
    }
}

function listProcesses(): Promise<TrackingProcess[]> {
    const script =
        "$ErrorActionPreference='SilentlyContinue'; [Console]::OutputEncoding=New-Object System.Text.UTF8Encoding $false; " +
        "ConvertTo-Json -Compress -InputObject @(Get-Process | Where-Object { $_.Path } | " +
        "ForEach-Object { [pscustomobject]@{ path = $_.Path; title = $_.MainWindowTitle } })";
    return new Promise((resolve) => {
        execFile(
            "powershell.exe",
            ["-NoProfile", "-NonInteractive", "-Command", script],
            { windowsHide: true, timeout: 15_000, maxBuffer: 16 * 1024 * 1024 },
            (err, stdout) => {
                if (err) return resolve([]);
                try {
                    const json: unknown = JSON.parse(stdout.replace(/^\uFEFF/, ""));
                    resolve((Array.isArray(json) ? json : [json]).filter(Boolean) as TrackingProcess[]);
                } catch {
                    resolve([]);
                }
            },
        );
    });
}

export function matchPcGames(processes: TrackingProcess[], games: TrackingGame[], emulators: Record<string, RegExp> = DEFAULT_EMULATORS): Set<number> {
    const found = new Set<number>();
    const paths = new Set(processes.map((p) => winPath(p.path)));
    const names = new Set(processes.map((p) => path.win32.basename(p.path).toLowerCase()));

    for (const g of games) {
        const target = g.trackingTarget?.trim();
        if (g.platform !== "PC" || !target) continue;
        if (/[\\/]/.test(target) ? paths.has(winPath(target)) : names.has(target.toLowerCase())) found.add(g.id);
    }

    for (const [platform, exe] of Object.entries(emulators)) {
        const titles = processes
            .filter((p) => p.title && exe.test(path.win32.basename(p.path)))
            .map((p) => ` ${words(p.title)} `);
        const candidates = games
            .filter((g) => g.platform === platform && words(g.trackingTitle ?? ""))
            .sort((a, b) => words(b.trackingTitle ?? "").length - words(a.trackingTitle ?? "").length);
        for (const title of titles) {
            const hit = candidates.find((g) => title.includes(` ${words(g.trackingTitle ?? "")} `));
            if (hit) found.add(hit.id);
        }
    }
    return found;
}
async function detectPc(games: TrackingGame[], settings: TrackingSettings): Promise<Set<number>> {
    if (process.platform !== "win32") return new Set();
    const relevant = games.some(
        (g) => (g.platform === "PC" && g.trackingTarget) || ((g.platform === "PS1" || g.platform === "PS2") && g.trackingTitle),
    );
    if (!relevant) return new Set();
    return matchPcGames(await listProcesses(), games, emulatorsFrom(settings));
}

export function startTracking(opts: TrackingOptions): TrackingService {
    const active = new Map<number, TrackingActive>();
    const misses = new Map<number, number>();
    const timers: NodeJS.Timeout[] = [];

    const emit = (event: TrackingEvent) => {
        try {
            opts.emit(event);
        } catch (e) {
            console.error("Emit failed:", e);
        }
    };

    const save = () => {
        try {
            fs.writeFileSync(opts.stateFile, JSON.stringify([...active.values()]));
        } catch (e) {
            console.error("Could not write state:", e);
        }
    };

    async function finish(s: TrackingActive, endMs: number) {
        const seconds = Math.round((Math.max(endMs, s.startedAt) - s.startedAt) / 1000);
        let saved = false;

        if (seconds >= MIN_SECONDS) {
            try {
                const game = getGame(eq(Game.id, s.gameId));
                if (game) {
                    const end = new Date(endMs).toISOString();

                    saveActivity({
                        mediaId: s.gameId,
                        mediaApiId: game.igdbId ?? null,
                        kind: "game-session",
                        category: "game",
                        title: game.title ?? s.title,
                        timestamp: end,
                        duration: seconds
                    });

                    updateGame(game.id, { lastPlayed: end });
                    saved = true;
                }
            } catch (e) {
                console.error("Could not save the session:", e);
            }
        }
        active.delete(s.gameId);
        misses.delete(s.gameId);

        save();

        console.log(`END ${s.title} ${seconds}s ${saved ? "(saved)" : "(not saved)"}`);

        emit({ type: "ended", gameId: s.gameId, title: s.title, seconds, saved });
    }

    async function apply(source: string, running: Set<number>, games: TrackingGame[]) {
        const now = Date.now();

        for (const id of running) {
            let s = active.get(id);

            if (s && now - s.lastSeen > STALE_MS) {
                await finish(s, s.lastSeen);
                s = undefined;
            }

            if (s) {
                s.lastSeen = now;
                misses.delete(id);
                continue;
            }

            const g = games.find((x) => x.id === id);
            if (!g) continue;

            const title = g.title ?? g.trackingTitle ?? `#${id}`;

            active.set(id, { gameId: id, title, startedAt: now, lastSeen: now, source });

            save();

            console.log(`START ${title}`);
            emit({ type: "started", gameId: id, title, startedAt: now });
        }

        for (const s of [...active.values()]) {
            if (s.source !== source || running.has(s.gameId)) continue;
            const n = (misses.get(s.gameId) ?? 0) + 1;
            misses.set(s.gameId, n);
            if (n >= MISSES_TO_END) await finish(s, s.lastSeen);
        }
    }

    try {
        const saved = JSON.parse(fs.readFileSync(opts.stateFile, "utf8")) as TrackingActive[];
        for (const s of saved) if (typeof s?.gameId === "number") active.set(s.gameId, s);
    } catch { }

    for (const s of [...active.values()]) {
        if (Date.now() - s.lastSeen > STALE_MS) void finish(s, s.lastSeen);
    }

    const detectors: Record<string, (games: TrackingGame[], settings: TrackingSettings) => Promise<Set<number>>> = {
        ps3: (games, settings) => detectPs3(settings.ps3Address ?? "", games),
        ps4: (games, settings) => detectPs4(settings.ps4Address ?? "", games),
        pc: (games, settings) => detectPc(games, settings),
    };

    for (const source of ["ps3", "ps4", "pc"] as const) {
        const settings = getConfig().gamePreferences;
        let busy = false;

        const poll = async () => {
            if (busy) return;
            busy = true;
            try {
                const games = getGames();
                await apply(source, await detectors[source](games, settings), games);
            } catch (e) {
                console.error(`${source} poll failed:`, e);
            } finally {
                busy = false;
            }
        };

        void poll();

        timers.push(setInterval(() => void poll(), DEFAULT_POLL[source] * 1000));
    }

    return {
        getSessions: () => [...active.values()].map(({ gameId, title, startedAt }) => ({ gameId, title, startedAt })),
        stop() {
            for (const t of timers) clearInterval(t);
            save();
        },
    };
}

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
const EXIT_CHECK_MS = 1000;
const CONFIRM_MS = 1000;
const OFFLINE_MS = 30_000;
const DEFAULT_POLL = { ps3: 5, ps4: 5, pc: 3 } as const;
const DEFAULT_EMULATORS: Record<string, RegExp> = { PS2: /^pcsx2/i, PS1: /^duckstation/i };

type GamePids = Map<number, number[]>;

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

function isAlive(pid: number): boolean {
    try {
        process.kill(pid, 0);
        return true;
    } catch (e) {
        return (e as NodeJS.ErrnoException).code !== "ESRCH";
    }
}

async function detectPs3(address: string, games: TrackingGame[]): Promise<Set<number> | null> {
    const ip = hostOf(address);
    if (!ip) return new Set();
    try {
        const res = await fetch(`http://${ip}/cpursx.ps3`, { signal: AbortSignal.timeout(4000) });
        if (!res.ok) return null;
        const code = /<a\b[^>]*>\s*([A-Z]{4}\d{5})\s*<\/a>/.exec(await res.text())?.[1];
        const hits = games.filter((g) => code && g.platform === "PS3" && g.trackingTarget?.trim().toUpperCase() === code);
        return new Set(hits.map((g) => g.id));
    } catch {
        return null;
    }
}

async function detectPs4(ftp: Client, address: string, games: TrackingGame[]): Promise<Set<number> | null> {
    const host = hostOf(address).split(":")[0] ?? "";
    if (!host) return new Set();
    try {
        if (ftp.closed) await ftp.access({ host, port: 2121, user: "anonymous", password: "guest", secure: false });
        const entries = await ftp.list("/mnt/sandbox");
        const ids = new Set(entries.map((e) => /^([A-Z0-9]{4}\d{5})(?:_\d+)?$/i.exec(e.name)?.[1]?.toUpperCase()).filter(Boolean));
        const hits = games.filter((g) => g.platform === "PS4" && ids.has(g.trackingTarget?.trim().toUpperCase()));
        return new Set(hits.map((g) => g.id));
    } catch {
        ftp.close();
        return null;
    }
}

const PS_SCRIPT = `
$ErrorActionPreference = 'SilentlyContinue'
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false
$list = foreach ($p in Get-Process) {
  [pscustomobject]@{ pid = $p.Id; name = $p.ProcessName; path = $p.Path; title = $p.MainWindowTitle }
}
ConvertTo-Json -InputObject @($list) -Compress
`;

let psFailed = false;
const psFail = (why: string) => {
    if (!psFailed) console.error("[tracking] PS tracking failed:", why);
    psFailed = true;
    return null;
};

function listProcesses(): Promise<TrackingProcess[] | null> {
    return new Promise((resolve) => {
        execFile(
            "powershell.exe",
            ["-NoProfile", "-NonInteractive", "-Command", PS_SCRIPT],
            { windowsHide: true, timeout: 15_000, maxBuffer: 16 * 1024 * 1024 },
            (err, stdout) => {
                if (err) return resolve(psFail(err.message));
                try {
                    const json: unknown = JSON.parse(stdout.replace(/^\uFEFF/, ""));
                    const rows = (Array.isArray(json) ? json : [json]) as Array<{ pid?: number; name?: string; path?: string | null; title?: string | null } | null>;
                    psFailed = false;
                    resolve(rows.flatMap((r) => (r ? [{ pid: r.pid ?? 0, name: r.name ?? "", path: r.path ?? "", title: r.title ?? "" }] : [])));
                } catch (e) {
                    resolve(psFail(`Parse error: ${e instanceof Error ? e.message : String(e)}`));
                }
            },
        );
    });
}

export function matchPcGames(
    processes: TrackingProcess[],
    games: TrackingGame[],
    emulators: Record<string, RegExp> = DEFAULT_EMULATORS,
    pids: GamePids = new Map(),
): Set<number> {
    const found = new Set<number>();

    for (const g of games) {
        const target = g.trackingTarget?.trim();
        if (g.platform !== "PC" || !target) continue;
        const exe = path.win32.basename(target).toLowerCase();
        const stem = exe.replace(/\.exe$/, "");
        const hasDir = /[\\/]/.test(target);
        const matches = processes.filter((p) => {
            if (!p.path) return p.name.toLowerCase() === stem;
            return hasDir
                ? winPath(p.path) === winPath(target)
                : path.win32.basename(p.path).toLowerCase() === target.toLowerCase();
        });
        if (!matches.length) continue;
        found.add(g.id);
        pids.set(g.id, matches.map((p) => p.pid));
    }

    for (const [platform, exe] of Object.entries(emulators)) {
        const windows = processes
            .filter((p) => p.title && exe.test(path.win32.basename(p.path)))
            .map((p) => ({ pid: p.pid, title: ` ${words(p.title)} ` }));
        const candidates = games
            .filter((g) => g.platform === platform && words(g.trackingTitle ?? ""))
            .sort((a, b) => words(b.trackingTitle ?? "").length - words(a.trackingTitle ?? "").length);
        for (const { pid, title } of windows) {
            const hit = candidates.find((g) => title.includes(` ${words(g.trackingTitle ?? "")} `));
            if (!hit) continue;
            found.add(hit.id);
            pids.set(hit.id, [pid]);
        }
    }
    return found;
}

async function detectPc(games: TrackingGame[], settings: TrackingSettings, pids: GamePids): Promise<Set<number> | null> {
    if (process.platform !== "win32") return new Set();
    const relevant = games.some(
        (g) => (g.platform === "PC" && g.trackingTarget) || ((g.platform === "PS1" || g.platform === "PS2") && g.trackingTitle),
    );
    if (!relevant) return new Set();
    const listed = await listProcesses();
    if (!listed) return null;

    const processes = listed.filter((p) => isAlive(p.pid));
    return matchPcGames(processes, games, emulatorsFrom(settings), pids);
}

export function startTracking(opts: TrackingOptions): TrackingService {
    const active = new Map<number, TrackingActive>();
    const misses = new Map<number, number>();
    const pids: GamePids = new Map();
    const timers: NodeJS.Timeout[] = [];
    const confirms = new Map<string, NodeJS.Timeout>();
    let stopped = false;
    let ftp = new Client(5000);
    let ftpAddress = "";

    const emit = (event: TrackingEvent) => {
        try {
            opts.emit(event);
        } catch (e) {
            console.error("[tracking] emit failed:", e);
        }
    };
    const save = () => {
        try {
            fs.writeFileSync(opts.stateFile, JSON.stringify([...active.values()]));
        } catch (e) {
            console.error("[tracking] could not write state:", e);
        }
    };

    const hasExited = (id: number) => {
        const known = pids.get(id);
        return !!known?.length && !known.some(isAlive);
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
                        duration: seconds,
                    });

                    const playtime = (game.playtime ?? 0) + seconds;
                    updateGame(game.id, { lastPlayed: end, playtime: playtime });
                    saved = true;
                }
            } catch (e) {
                console.error("[tracking] Could not save the session:", e);
            }
        }
        active.delete(s.gameId);
        misses.delete(s.gameId);
        pids.delete(s.gameId);
        save();
        console.log(`[tracking] END ${s.title} ${seconds}s ${saved ? "(saved)" : "(not saved)"}`);
        emit({ type: "ended", gameId: s.gameId, title: s.title, seconds, saved });
    }

    async function apply(source: string, running: Set<number>, games: Game[]) {
        const now = Date.now();

        for (const id of running) {
            let s = active.get(id);

            if (s && now - s.lastSeen > STALE_MS) {
                const known = pids.get(id);
                await finish(s, s.lastSeen);
                if (known) pids.set(id, known);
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

            console.log(`[tracking] START ${title}`);
            emit({ type: "started", gameId: id, title, startedAt: now });
        }

        for (const s of [...active.values()]) {
            if (s.source !== source || running.has(s.gameId)) continue;
            const n = (misses.get(s.gameId) ?? 0) + 1;
            misses.set(s.gameId, n);
            const isPcGame = games.find((x) => x.id === s.gameId)?.platform === "PC";
            const needed = source === "pc" && (isPcGame || hasExited(s.gameId)) ? 1 : MISSES_TO_END;
            if (n >= needed) await finish(s, s.lastSeen);
        }
    }

    try {
        const saved = JSON.parse(fs.readFileSync(opts.stateFile, "utf8")) as TrackingActive[];
        for (const s of saved) if (typeof s?.gameId === "number") active.set(s.gameId, s);
    } catch { }

    for (const s of [...active.values()]) {
        if (Date.now() - s.lastSeen > STALE_MS) void finish(s, s.lastSeen);
    }

    const detectors: Record<string, (games: TrackingGame[], settings: TrackingSettings) => Promise<Set<number> | null>> = {
        ps3: (games, settings) => detectPs3(settings.ps3Address ?? "", games),
        ps4: (games, settings) => {
            const address = settings.ps4Address ?? "";
            if (address !== ftpAddress) {
                ftp.close();
                ftp = new Client(5000);
                ftpAddress = address;
            }
            return detectPs4(ftp, address, games);
        },
        pc: (games, settings) => detectPc(games, settings, pids),
    };

    const polls: Record<string, () => Promise<void>> = {};

    for (const source of ["ps3", "ps4", "pc"] as const) {
        let busy = false;

        const poll = async () => {
            if (busy) return;
            busy = true;
            try {
                const games = getGames();
                const running = await detectors[source](games, getConfig().gamePreferences);
                if (running) {
                    await apply(source, running, games);
                } else {
                    for (const s of [...active.values()]) {
                        if (s.source === source && Date.now() - s.lastSeen > OFFLINE_MS) await finish(s, s.lastSeen);
                    }
                }
            } catch (e) {
                console.error(`[tracking] ${source} poll failed:`, e);
            } finally {
                busy = false;
                clearTimeout(confirms.get(source));
                const pending = [...active.values()].some((s) => s.source === source && misses.has(s.gameId));
                if (pending && !stopped) confirms.set(source, setTimeout(() => void poll(), CONFIRM_MS));
            }
        };

        polls[source] = poll;
        void poll();

        timers.push(setInterval(() => void poll(), DEFAULT_POLL[source] * 1000));
    }

    timers.push(setInterval(() => {
        if ([...active.values()].some((s) => s.source === "pc" && hasExited(s.gameId))) void polls.pc?.();
    }, EXIT_CHECK_MS));

    return {
        getSessions: () => [...active.values()].map(({ gameId, title, startedAt }) => ({ gameId, title, startedAt })),
        stop() {
            stopped = true;
            for (const t of timers) clearInterval(t);
            for (const t of confirms.values()) clearTimeout(t);
            ftp.close();
            save();
        },
    };
}
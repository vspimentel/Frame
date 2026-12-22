import fs from "node:fs/promises";
import { rmSync } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { spawn, type ChildProcess } from "node:child_process";
import { app } from "electron";
import { getGamePath } from "./game-service";
import type { GameArchiveEntry, GameArchiveEvent, GameArchiveResult, GameFile } from "../../types/game";
import { existsSync } from "node:fs";
import { ResultResponse } from "../../types/common";

class PasswordError extends Error { }

function binary(): string {
    const exe = process.platform === "win32" ? "7z.exe" : "7zz";

    if (app.isPackaged) return path.join(process.resourcesPath, "7zip", exe);

    let dir = app.getAppPath();
    for (let i = 0; i < 5; i++, dir = path.dirname(dir)) {
        const candidate = path.join(dir, "resources", "7zip", exe);
        if (existsSync(candidate)) return candidate;
    }
    throw new Error("7-Zip binary not found in resources/7zip.");
}

export function safeEntry(name: string): string {
    const normalized = name.replaceAll("\\", "/").replace(/\/$/, "");
    const unsafe = (part: string) => !part || /[. ]$/.test(part) || /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(part) || /[<>:"|?*\x00-\x1f]/.test(part);
    if (!normalized || normalized.split("/").some(unsafe)) throw new Error("The archive contains an unsafe file path.");
    return normalized;
}

export function run7z(args: string[], onOutput: (text: string) => void): { child: ChildProcess; done: Promise<void> } {
    const child = spawn(binary(), args, { stdio: ["ignore", "pipe", "pipe"], windowsHide: true });
    let errors = "";

    child.stdout!.setEncoding("utf8").on("data", onOutput);
    child.stderr!.setEncoding("utf8").on("data", (text: string) => { errors = (errors + text).slice(-4000); });

    const done = new Promise<void>((resolve, reject) => {
        child.on("error", reject);
        child.on("close", (code) => {
            if (code === 0) return resolve();
            if (/wrong password|encrypted (file|archive)/i.test(errors)) return reject(new PasswordError());
            reject(new Error(errors.trim() || `7-Zip failed (code ${code}).`));
        });
    });

    return { child, done };
}

export async function listEntries(file: string, password = ""): Promise<GameArchiveEntry[]> {
    let output = "";
    await run7z(["l", "-slt", "-sccUTF-8", `-p${password}`, "--", file], (text) => { output += text; }).done;

    const body = output.replaceAll("\r", "").split("\n----------\n")[1] ?? "";

    return body.split("\n\n").flatMap((block) => {
        const fields = new Map(block.split("\n").map((line) => {
            const [key, ...value] = line.split(" = ");
            return [key, value.join(" = ")] as const;
        }));
        const original = fields.get("Path");
        if (!original) return [];

        const attributes = fields.get("Attributes") ?? "";
        if (fields.get("Symbolic Link") || fields.get("Hard Link") || /(^|\s)l[rwxst-]{9}/.test(attributes)) {
            throw new Error("The archive contains links, which are not allowed.");
        }

        return [{
            name: safeEntry(original),
            original,
            size: Number(fields.get("Size") || 0),
            directory: fields.get("Folder") === "+" || attributes.startsWith("D"),
            encrypted: fields.get("Encrypted") === "+",
        }];
    });
}

const listings = new Map<string, Promise<GameArchiveEntry[]>>();

export async function listEntriesCached(file: string, password = ""): Promise<GameArchiveEntry[]> {
    const { mtimeMs, size } = await fs.stat(file);
    const key = JSON.stringify([file, mtimeMs, size, password]);

    let listing = listings.get(key);
    if (!listing) {
        listing = listEntries(file, password);
        listings.set(key, listing);
        listing.catch(() => listings.delete(key));
        if (listings.size > 4) listings.delete(listings.keys().next().value!);
    }
    return listing;
}


type Notify = (event: GameArchiveEvent) => void;

const SUPPORTED = /\.(rar|(zip|7z)(\.001)?)$/i;
const ARCHIVE_SUFFIX = /(\.part\d+)?\.rar$|\.(zip|7z)(\.001)?$/i;
const jobs = new Map<string, { child: ChildProcess; destination: string; cancelled: boolean }>();
const busy = new Set<string>();

function archiveError(error: unknown, password?: string): GameArchiveResult {
    if (error instanceof PasswordError) {
        return { status: "password", message: password ? "Incorrect password or damaged archive." : "This archive requires a password." };
    }
    return { status: "error", message: error instanceof Error ? error.message : "Could not read the archive." };
}

async function openArchive(gameId: number, archive: string, password?: string) {
    const file = getGamePath(gameId, archive);
    if (!SUPPORTED.test(file)) throw new Error("Only ZIP, RAR and 7z archives are supported.");
    return { file, entries: await listEntriesCached(file, password) };
}

export async function listGameArchive(gameId: number, archive: string, password?: string, innerPath = ""): Promise<GameArchiveResult> {
    try {
        const { file, entries } = await openArchive(gameId, archive, password);
        if (!password && entries.some((entry) => entry.encrypted)) throw new PasswordError();

        const prefix = innerPath ? safeEntry(innerPath) + "/" : "";
        const children = new Map<string, GameFile>();

        for (const entry of entries) {
            if (!entry.name.startsWith(prefix)) continue;

            const [name, ...rest] = entry.name.slice(prefix.length).split("/");
            if (!name) continue;

            const directory = rest.length > 0 || entry.directory;

            if (!children.has(name) || directory) {
                children.set(name, {
                    name,
                    path: prefix + name,
                    extension: directory ? "" : path.posix.extname(name),
                    isDirectory: directory,
                    size: directory ? 0 : entry.size,
                    type: directory ? "Directory" : "File",
                    archivePath: file
                });
            }
        }

        const counts = new Map<string, number>();
        for (const entry of entries) {
            if (entry.directory) continue;
            const folder = path.posix.dirname(entry.name);
            counts.set(folder, (counts.get(folder) ?? 0) + 1);
        }
        for (const child of children.values()) {
            if (child.isDirectory) child.fileCount = counts.get(child.path) ?? 0;
        }

        return {
            status: "ok",
            files: [...children.values()].sort((a, b) => Number(b.isDirectory) - Number(a.isDirectory) || a.name.localeCompare(b.name))
        };
    } catch (error) {
        return archiveError(error, password);
    }
}

async function createDestination(file: string, preview: boolean): Promise<string> {
    if (preview) {
        const parent = path.join(app.getPath("userData"), "Cache", "game-archive-preview");
        await fs.mkdir(parent, { recursive: true });
        const candidate = path.join(parent, randomUUID());
        await fs.mkdir(candidate);
        return candidate;
    }

    const base = file.replace(ARCHIVE_SUFFIX, "");
    for (let index = 0; ; index++) {
        const candidate = index ? `${base} (${index})` : base;
        try {
            await fs.mkdir(candidate);
            return candidate;
        } catch (error) {
            if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
        }
    }
}

export async function extractGameArchive(gameId: number, archive: string, password: string | undefined, innerPath: string | undefined, notify: Notify): Promise<GameArchiveResult> {
    const key = JSON.stringify([gameId, archive, innerPath ?? ""]);
    if (busy.has(key)) return { status: "error", message: "This extraction is already running." };
    busy.add(key);

    let destination: string | undefined;
    try {
        const { file, entries } = await openArchive(gameId, archive, password);
        const inner = innerPath ? safeEntry(innerPath) : undefined;

        let selected: GameArchiveEntry | undefined;
        if (inner) {
            selected = entries.find((entry) => entry.name === inner);
            const child = selected ? undefined : entries.find((entry) => entry.name.startsWith(inner + "/"));
            if (!selected && !child) {
                console.error("[archive] entry not found", { inner, total: entries.length, sample: entries.slice(0, 5).map((entry) => entry.name) });
                throw new Error(`Archive entry not found: ${inner}`);
            }
            if (child) selected = { ...child, original: child.original.slice(0, inner.length), directory: true };
        }

        const needsPassword = entries.some((entry) => entry.encrypted && (!inner || entry.name === inner || entry.name.startsWith(inner + "/")));
        if (!password && needsPassword) throw new PasswordError();

        const target = destination = await createDestination(file, !!inner);
        const extractedPath = inner ? path.join(target, inner) : target;
        const jobId = randomUUID();
        let last = -1;

        const args = ["x", "-y", "-bsp1", "-bb0", "-spd", "-sccUTF-8", `-o${target}`, `-p${password ?? ""}`, "--", file];
        if (selected) args.push(selected.original);

        const { child, done } = run7z(args, (text) => {
            const match = [...text.matchAll(/(?:^|[\r\n\b])\s*(\d{1,3})%/g)].pop();
            const percent = match ? Number(match[1]) : last;
            if (percent === last) return;
            last = percent;
            notify({ type: "progress", jobId, archive, percent, kind: "extract" });
        });
        const job = { child, destination: target, cancelled: false };
        jobs.set(jobId, job);

        void done
            .then(async () => {
                await fs.access(extractedPath);
                notify({ type: "done", jobId, archive, path: extractedPath, kind: "extract" });
            })
            .catch(async (error) => {
                await fs.rm(target, { recursive: true, force: true }).catch(() => undefined);
                if (job.cancelled) return notify({ type: "cancelled", jobId, archive, kind: "extract" });
                const { status, message } = archiveError(error, password);
                notify({ type: "error", jobId, archive, message: message!, needsPassword: status === "password", kind: "extract" });
            })
            .finally(() => {
                jobs.delete(jobId);
                busy.delete(key);
            });

        await new Promise<void>((resolve, reject) => {
            child.once("spawn", resolve);
            child.once("error", reject);
        });

        return { status: "started", jobId, message: "Extraction started." };
    } catch (error) {
        busy.delete(key);
        if (destination) await fs.rm(destination, { recursive: true, force: true }).catch(() => undefined);
        return archiveError(error, password);

    }
}

export async function cancelExtraction(jobId: string): Promise<ResultResponse> {
    const job = jobs.get(jobId);
    if (!job) return { success: false, message: "No extraction job found with the given ID." };
    job.cancelled = true;
    job.child.kill();
    return { success: true, message: "Extraction job cancelled." };
}

export function stopAllExtractions(): void {
    for (const { child, destination } of jobs.values()) {
        child.kill();
        try {
            rmSync(destination, { recursive: true, force: true, maxRetries: 3 });
        } catch { }
    }
}

import fs from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { app } from "electron";
import AdmZip from "adm-zip";
import { extractArchive as extractRar, extractMember, isRarError, listEntriesDetailed } from "@yjdyamv/rar-rs";
import type { GameArchiveResult, GameFile } from "../../types/game";
import { Entry } from "../../types/common";
import { getGamePath } from "./game-service";

function safeEntry(name: string): string {
    const normalized = name.replaceAll("\\", "/").replace(/\/$/, "");

    const parts = normalized.split("/");
    if (!normalized || normalized.startsWith("/") || parts.some((part) => !part || /[. ]$/.test(part) || /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(part) || /[<>:"|?*\x00-\x1f]/.test(part))) {
        throw new Error("The archive contains an unsafe file path.");
    }

    return normalized;
}

function archiveError(error: unknown, password?: string): GameArchiveResult {
    const message = error instanceof Error ? error.message : "Could not read the archive.";
    if ((isRarError(error) && ["encrypted", "wrong_password"].includes(error.rarCode)) || /password|decrypt|encrypted|bad.*crc/i.test(message)) {
        return {
            status: "password",
            message: password
                ? "Incorrect password or damaged archive."
                : "This archive requires a password."
        };
    }
    return { status: "error", message };
}

async function entriesFor(file: string, password?: string): Promise<Entry[]> {
    if (/\.zip$/i.test(file)) {
        return new AdmZip(file).getEntries().map((entry) => ({
            name: safeEntry(entry.entryName),
            original: entry.entryName,
            size: entry.header.size,
            directory: entry.isDirectory,
            encrypted: !!(entry.header.flags & 1),
        }));
    }

    if (/\.rar$/i.test(file)) {
        const entries = await listEntriesDetailed(file, password);
        return entries.map((entry) => ({
            name: safeEntry(entry.name),
            original: entry.name,
            size: entry.size,
            directory: entry.isDir,
            encrypted: false,
        }));
    }
    throw new Error("Only ZIP and RAR archives are supported.");
}

export async function listGameArchive(gameId: number, archive: string, password?: string, innerPath = ""): Promise<GameArchiveResult> {
    try {
        const archivePath = getGamePath(gameId, archive);
        const entries = await entriesFor(archivePath, password);

        if (!password && entries.some((entry) => entry.encrypted)) return {
            status: "password",
            message: "This archive requires a password."
        };

        const prefix = innerPath ? safeEntry(innerPath) + "/" : "";
        const children = new Map<string, GameFile>();

        for (const entry of entries) {
            if (!entry.name.startsWith(prefix)) continue;

            const remainder = entry.name.slice(prefix.length);

            if (!remainder) continue;

            const [name, ...rest] = remainder.split("/");
            const childPath = prefix + name;
            const directory = rest.length > 0 || entry.directory;

            if (!children.has(name) || directory) {
                children.set(name, {
                    name,
                    path: childPath,
                    extension: directory ? "" : path.posix.extname(name),
                    isDirectory: directory,
                    size: directory ? 0 : entry.size,
                    type: directory ? "Directory" : "File",
                    archivePath
                });
            }
        }

        for (const child of children.values()) {
            if (child.isDirectory) child.fileCount = entries.filter((entry) => !entry.directory && path.posix.dirname(entry.name) === child.path).length;
        }

        return {
            status: "ok",
            files: [...children.values()].sort((a, b) => Number(b.isDirectory) - Number(a.isDirectory) || a.name.localeCompare(b.name))
        };
    } catch (error) {
        return archiveError(error, password);
    }
}

async function unpack(file: string, destination: string, password?: string, innerPath?: string): Promise<string | undefined> {
    const entries = await entriesFor(file, password);

    if (!password && entries.some((entry) => entry.encrypted && (!innerPath || entry.name === innerPath))) {
        throw new Error("Password required.");
    }

    const innerFile = innerPath ? entries.find((entry) => entry.name === innerPath && !entry.directory) : undefined;
    const innerDirectory = !!innerPath && entries.some((entry) => entry.name.startsWith(innerPath + "/") || (entry.name === innerPath && entry.directory));

    if (innerPath && !innerFile && !innerDirectory) throw new Error("Archive file not found.");

    if (/\.zip$/i.test(file)) {
        const zip = new AdmZip(file);
        for (const entry of zip.getEntries()) {
            const name = safeEntry(entry.entryName);

            if (innerPath && name !== innerPath && !name.startsWith(innerPath + "/")) continue;

            const output = path.join(destination, name);

            if (entry.isDirectory) {
                await fs.mkdir(output, { recursive: true });
            } else {
                await fs.mkdir(path.dirname(output), { recursive: true });

                const data = zip.readFile(entry, password);
                if (!data) throw new Error("Could not read archive entry.");

                await fs.writeFile(output, data, { flag: "wx" });
            }
        }
    } else if (innerFile) {
        return await extractMember(file, innerFile.original, destination, password);
    } else if (innerDirectory) {
        for (const entry of entries.filter((entry) => !entry.directory && entry.name.startsWith(innerPath + "/"))) {
            await extractMember(file, entry.original, destination, password);
        }
        await fs.mkdir(path.join(destination, innerPath!), { recursive: true });
    } else {
        const result = await extractRar(file, { destPath: destination, password, skipLinks: true });
        if (result.refused.length || result.failures.length) throw new Error("Some archive entries could not be extracted safely.");
    }

    return innerPath ? path.join(destination, innerPath) : undefined;
}

export async function extractGameArchive(gameId: number, archive: string, password?: string, innerPath?: string): Promise<GameArchiveResult> {
    let destination: string | undefined;
    try {
        const file = getGamePath(gameId, archive);

        if (!/\.(zip|rar)$/i.test(file)) throw new Error("Unsupported archive format.");

        if (innerPath) {
            innerPath = safeEntry(innerPath);

            const parent = path.join(app.getPath("userData"), "Cache", "game-archive-preview");
            await fs.mkdir(parent, { recursive: true });

            const candidate = path.join(parent, randomUUID());
            await fs.mkdir(candidate);

            destination = candidate;
        } else {
            const base = file.slice(0, -path.extname(file).length);

            for (let index = 0; ; index++) {
                const candidate = index ? `${base} (${index})` : base;
                try {
                    await fs.mkdir(candidate);
                    destination = candidate;
                    break;
                } catch (error) {
                    if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
                }
            }
        }

        const extracted = await unpack(file, destination, password, innerPath);

        if (innerPath && !extracted) throw new Error("Archive file was not extracted.");

        if (extracted) {
            const relative = path.relative(destination, extracted);
            if (!relative || relative === ".." || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative)) throw new Error("Invalid extracted file path.");
        }

        const extractedPath = path.join(destination, innerPath || "");

        return {
            status: "ok",
            message: innerPath
                ? "File extracted successfully."
                : "Archive extracted successfully.",
            path: extractedPath
        };
    } catch (error) {
        if (destination) await fs.rm(destination, { recursive: true, force: true }).catch(() => undefined);
        return archiveError(error, password);
    }
}


import { and, eq } from "drizzle-orm";
import { deleteGame, getGame, updateGame } from "../database/services/game-db-service";
import { DownloadSource, ResultResponse } from "../types/common";
import { Activity, Game } from "../database/schema";
import { addGame, formatGameFolder, formatGameInfo, getGameInfo, getGameMetadata, getGamePath, readGameFiles, updateActivities } from "../services/games/game-service";
import type { GameArchiveEvent, GameArchiveResult, GameFile } from "../types/game";
import path from "node:path";
import { getActivities, updateActivity } from "../database/services/activity-db-service";
import { saveGameUnlisted } from "../database/services/game-unlisted-db-service";
import { updateReview } from "../database/services/review-db-service";
import fs from "node:fs/promises";
import { createReadStream, createWriteStream, existsSync, rmSync } from "node:fs";
import { hasBackup } from "./sources";
import { ensureDirectory, getImage, pathToCacheURL } from "../utils/common";
import { IMAGE_EXTENSIONS } from "../utils/constants";
import { cacheRoot } from "../services/cache-service";
import { pipeline } from "node:stream/promises";
import { randomUUID } from "node:crypto";
import { Transform } from "node:stream";
import { spawn } from "node:child_process";
import { shell } from "electron";
import { getConfig } from "../services/config-service";

export async function changeGameData(gameId: number, values: string): Promise<ResultResponse> {
    const parsedValues = JSON.parse(values) as Partial<Game>;
    const game = getGame(eq(Game.id, gameId));

    if (!game) return { success: false, message: "Game not found" };

    try {
        if (parsedValues.platform && !["PC", "PS1", "PS2", "PS3", "PS4"].includes(parsedValues.platform)) throw new Error("Invalid platform.");

        const changes = {
            ...(parsedValues.platform ? { platform: parsedValues.platform } : {}),
            ...(parsedValues.trackingTitle ? { trackingTitle: parsedValues.trackingTitle } : {}),
            ...(parsedValues.trackingTarget ? { trackingTarget: parsedValues.trackingTarget } : {}),
        };

        updateGame(game.id, changes)

        return { success: true, message: "Game setup saved." };
    } catch (error) {
        return { success: false, message: error instanceof Error ? error.message : "Could not update game." };
    }
}

function launchExe(exePath: string, args: string[] = []): Promise<ResultResponse> {
    return new Promise((resolve) => {
        if (!existsSync(exePath)) {
            return resolve({ success: false, message: "Executable not found" });
        }

        const child = spawn(exePath, args, {
            cwd: path.dirname(exePath),
            detached: true,
            stdio: 'ignore'
        })

        child.once('spawn', () => {
            child.unref()
            resolve({ success: true })
        })

        child.once('error', async (err: NodeJS.ErrnoException) => {
            if (err.code === 'EACCES' && args.length === 0) {
                const error = await shell.openPath(exePath)
                return resolve(error ? { success: false, message: "Failed to launch executable" } : { success: true })
            }
            resolve({ success: false, message: err.message || "Failed to launch executable" })
        })
    })
}


export async function launchGame(gameId: number): Promise<ResultResponse> {
    const game = getGame(eq(Game.id, gameId));

    if (!game) return { success: false, message: "Game not found" };

    if (!game.trackingTarget || !game.platform) return { success: false, message: "Game information is missing." };

    if (game.platform === "PC") {
        await launchExe(game.trackingTarget);
    } else if (game.platform === "PS2") {
        if (!existsSync(game.trackingTarget)) return { success: false, message: "PS2 executable not found." };
        const emuPath = getConfig().gamePreferences?.ps2EmuPath
        if (!emuPath) return { success: false, message: "PS2 emulator path is not set." };
        await launchExe(emuPath, ['-batch', '-fullscreen', '--', game.trackingTarget]);
    }

    return { success: true };
}

export async function addGameFolder(gameId: number, folderPath: string): Promise<ResultResponse> {
    const folder = path.basename(folderPath);
    const root = path.dirname(folderPath);

    const existingGame = getGame(and(
        eq(Game.folder, folder),
        eq(Game.root, root)
    ));
    if (existingGame) return { success: false, message: "This folder is already associated with another game." };

    const formattedFolder = formatGameFolder(folder, root);

    if (!formattedFolder) return { success: false, message: "Invalid game folder" };

    const game = getGame(eq(Game.id, gameId));

    if (!game) return { success: false, message: "Game not found" };

    updateGame(gameId, {
        folder: formattedFolder.name,
        root: formattedFolder.root,
    })

    return updateGameFiles(gameId);
}

export async function updateGameFiles(gameId: number): Promise<ResultResponse> {
    const game = getGame(eq(Game.id, gameId));

    if (!game) return { success: false, message: "Game not found" };

    try {
        if (!game.folder || !game.root) return { success: false, message: "Game folder or root is not set" };
        await fs.stat(path.join(game.root, game.folder));
    } catch (error) {
        const sources = JSON.parse(game.sources || "[]") as DownloadSource[];
        sources.filter(async (source) => source.type === 'link' || (source.type === "torrent" && !(await hasBackup(source.source))));
        updateGame(gameId, {
            folder: null,
            root: null,
            filesize: null,
        });
        return { success: false, message: error instanceof Error ? error.message : "Movie folder not found" };
    }

    const folder = formatGameFolder(game.folder, game.root);

    if (!folder) return { success: false, message: "Invalid game folder" };

    const metadata = await getGameMetadata(folder);

    try {
        updateGame(gameId, metadata);
        await readGameFiles(game);
    }
    catch (error) { return { success: false, message: `Failed to update game files: ${error instanceof Error ? error.message : "Unknown error"}` }; }

    return { success: true, message: "Game data updated successfully" };
}

export async function setGameTarget(gameId: number, file: GameFile): Promise<ResultResponse> {
    try {
        const game = getGame(eq(Game.id, gameId));

        if (!game?.root || !game.folder) throw new Error("Game folder is missing.");

        const root = path.resolve(game.root, game.folder);
        const source = path.resolve(root, file.archivePath || file.path);
        const relative = path.relative(root, source);

        if ((!relative && !file.isDirectory) || relative === ".." || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative)) throw new Error("Invalid target path.");

        await fs.stat(source);

        const target = { ...file, ...(file.archivePath ? { archivePath: source } : { path: source }) };

        updateGame(gameId, { target: JSON.stringify(target) })

        return { success: true, message: "Target updated." };
    } catch (error) {
        return { success: false, message: error instanceof Error ? error.message : "Could not update target." };
    }
}

export async function changeGame(gameId: number, igdbId: number): Promise<ResultResponse> {
    const game = getGame(eq(Game.id, gameId));

    if (!game) return { success: false, message: "Game not found" };

    const gameInfo = await getGameInfo(undefined, igdbId);

    if (!gameInfo) return { success: false, message: `Failed to retrieve game info for ID ${igdbId}` };

    const gameData = await formatGameInfo(gameInfo);

    const updatedGame = updateGame(gameId, gameData);

    if (!updatedGame) return { success: false, message: "Failed to update game" };

    if (updatedGame.igdbId) await updateActivities(updatedGame);

    return { success: true, message: "Game updated successfully" };
}

export async function addGameManually(igdbId: number, folderPath?: string): Promise<ResultResponse> {
    if (folderPath) {
        const folder = path.basename(folderPath);
        const root = path.dirname(folderPath);

        const existingGame = getGame(and(
            eq(Game.folder, folder),
            eq(Game.root, root)
        ));
        if (existingGame) return { success: false, message: "This folder is already associated with another game." };
    }

    try { await addGame(folderPath, igdbId); }
    catch (error) { return { success: false, message: `Failed to add game: ${(error as Error).message}` }; }

    return { success: true, message: "Game added successfully" };
}

export async function removeGameEntry(gameId: number): Promise<ResultResponse> {
    const game = getGame(eq(Game.id, gameId));

    if (!game) return { success: false, message: "Game not found" };

    const activities = getActivities(and(
        eq(Activity.mediaId, game.id),
        eq(Activity.mediaApiId, (game.igdbId || game.id))
    ));

    if (activities.length > 0) {
        const gameUnlisted = saveGameUnlisted({
            igdbId: game.igdbId,
            title: game.title,
            poster: game.poster,
        });

        if (!gameUnlisted) {
            return { success: false, message: "Failed to save unlisted game entry" };
        }

        for (const activity of activities) {
            updateActivity(activity.id, {
                mediaId: gameUnlisted.id,
                mediaApiId: gameUnlisted.igdbId || gameUnlisted.id,
            });
            if (activity.reviewId) {
                updateReview(activity.reviewId, { mediaId: gameUnlisted.id });
            }
        }
    }

    try {
        deleteGame(gameId);
    } catch (error) {
        return { success: false, message: `Failed to remove game entry: ${(error as Error).message}` };
    }

    return { success: true, message: "Game entry removed successfully" };
}

export async function changeGameImage(gameId: number, imagePath: string, type: string): Promise<ResultResponse> {
    if (type !== "poster" && type !== "backdrop") return { success: false, message: "Invalid game image type" };

    if (!getGame(eq(Game.id, gameId))) return { success: false, message: "Game not found" };

    const imageUrl = /^https?:\/\//i.test(imagePath)
        ? imagePath
        : `https://images.igdb.com/igdb/image/upload/t_1080p/${imagePath}.jpg`;

    try {
        const image = await getImage(imageUrl, "games");
        updateGame(gameId, { [type]: image, [`${type}Filename`]: imagePath });
        return { success: true, message: `Game ${type} updated successfully` };
    } catch (error) {
        return { success: false, message: `Failed to update game ${type}: ${error instanceof Error ? error.message : "Unknown error"}` };
    }
}

export async function changeGameSteamGridId(gameId: number, steamGridId: number): Promise<ResultResponse> {
    const game = getGame(eq(Game.id, gameId));

    if (!game) return { success: false, message: "Game not found" };

    const updatedGame = updateGame(gameId, { steamGridId: steamGridId });

    if (!updatedGame) return { success: false, message: "Failed to update game Steam Grid ID" };

    return { success: true, message: "Anime updated successfully" };
}

export async function selectLocalGameImage(gameId: number, sourcePath: string, type: string): Promise<ResultResponse> {
    if (type !== "poster" && type !== "backdrop") return { success: false, message: "Invalid game image type" };

    if (!getGame(eq(Game.id, gameId))) return { success: false, message: "Game not found" };

    const sourceFilePath = path.resolve(sourcePath);
    const extension = path.extname(sourceFilePath).toLowerCase();
    if (!IMAGE_EXTENSIONS.includes(extension)) {
        return { success: false, message: "Unsupported image file format" };
    }

    const directory = path.join(cacheRoot(), "images", "games");
    const filename = `${gameId}-${type}-${path.basename(sourceFilePath)}`;
    const destination = path.join(directory, filename);

    try {
        await ensureDirectory(directory);
        await fs.copyFile(sourceFilePath, destination);
        updateGame(gameId, { [type]: pathToCacheURL(destination), [`${type}Filename`]: filename });
        return { success: true, message: `Game ${type} updated successfully` };
    } catch (error) {
        return { success: false, message: `Failed to update game ${type}: ${error instanceof Error ? error.message : "Unknown error"}` };
    }
}

type Notify = (event: GameArchiveEvent) => void;

const copies = new Map<string, { controller: AbortController; target: string }>();

async function measure(from: string): Promise<number> {
    const stat = await fs.lstat(from);
    if (stat.isSymbolicLink()) throw new Error("Links cannot be copied.");
    if (!stat.isDirectory()) return stat.size;

    let total = 0;
    for (const name of await fs.readdir(from)) total += await measure(path.join(from, name));
    return total;
}

async function copyItem(from: string, to: string, signal: AbortSignal, onBytes: (bytes: number) => void): Promise<void> {
    const stat = await fs.lstat(from);
    if (stat.isSymbolicLink()) throw new Error("Links cannot be copied.");

    if (stat.isDirectory()) {
        await fs.mkdir(to);
        for (const name of await fs.readdir(from)) await copyItem(path.join(from, name), path.join(to, name), signal, onBytes);
        return;
    }

    const counter = new Transform({
        transform(chunk, _encoding, callback) {
            onBytes(chunk.length);
            callback(null, chunk);
        }
    });

    await pipeline(createReadStream(from), counter, createWriteStream(to, { flags: "wx" }), { signal });
}

export async function startCopyGameFile(gameId: number, source: string, destination: string, notify: Notify): Promise<GameArchiveResult> {
    try {
        const from = getGamePath(gameId, source);
        const target = path.join(destination, path.basename(from));
        const relative = path.relative(from, target);

        if (!relative || (!relative.startsWith(`..${path.sep}`) && relative !== ".." && !path.isAbsolute(relative))) throw new Error("Cannot copy into the source folder.");

        if (!(await fs.stat(destination)).isDirectory()) throw new Error("Choose an existing destination folder.");

        try {
            await fs.lstat(target);
            throw new Error("An item with this name already exists at the destination.");
        } catch (error) {
            if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
        }

        const total = await measure(from);
        const jobId = randomUUID();
        const archive = path.basename(from);
        const controller = new AbortController();
        copies.set(jobId, { controller, target });

        let copied = 0;
        let last = -1;
        const onBytes = (bytes: number) => {
            copied += bytes;
            const percent = total ? Math.min(100, Math.floor((copied / total) * 100)) : 0;
            if (percent === last) return;
            last = percent;
            notify({ type: "progress", jobId, archive, kind: "copy", percent });
        };

        void copyItem(from, target, controller.signal, onBytes)
            .then(() => notify({ type: "done", jobId, archive, kind: "copy", path: target }))
            .catch(async (error) => {
                await fs.rm(target, { recursive: true, force: true }).catch(() => undefined);
                if (controller.signal.aborted) return notify({ type: "cancelled", jobId, archive, kind: "copy" });
                notify({
                    type: "error", jobId, archive, kind: "copy", needsPassword: false,
                    message: error instanceof Error ? error.message : "Could not copy the target."
                });
            })
            .finally(() => copies.delete(jobId));

        return { status: "started", jobId, message: "Copy started." };
    } catch (error) {
        return { status: "error", message: error instanceof Error ? error.message : "Could not copy the target." };
    }
}

export async function cancelCopy(jobId: string): Promise<ResultResponse> {
    copies.get(jobId)?.controller.abort();
    return { success: true };
}

export function stopAllCopies(): void {
    for (const { controller, target } of copies.values()) {
        controller.abort();
        try {
            rmSync(target, { recursive: true, force: true, maxRetries: 3 });
        } catch { }
    }
}

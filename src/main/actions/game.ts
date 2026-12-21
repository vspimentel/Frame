import { and, eq } from "drizzle-orm";
import { deleteGame, getGame, updateGame } from "../database/services/game-db-service";
import { DownloadSource, ResultResponse } from "../types/common";
import { Activity, Game } from "../database/schema";
import { addGame, formatGameFolder, formatGameInfo, getGameInfo, getGameMetadata, readGameFiles, updateActivities } from "../services/games/game-service";
import type { GameFile } from "../types/game";
import path from "node:path";
import { getActivities, updateActivity } from "../database/services/activity-db-service";
import { saveGameUnlisted } from "../database/services/game-unlisted-db-service";
import { updateReview } from "../database/services/review-db-service";
import { copyFile, stat } from "node:fs/promises";
import { hasBackup } from "./sources";
import { ensureDirectory, getImage, pathToCacheURL } from "../utils/common";
import { IMAGE_EXTENSIONS } from "../utils/constants";
import { cacheRoot } from "../services/cache-service";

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
        await stat(path.join(game.root, game.folder));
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

        await stat(source);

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
        await copyFile(sourceFilePath, destination);
        updateGame(gameId, { [type]: pathToCacheURL(destination), [`${type}Filename`]: filename });
        return { success: true, message: `Game ${type} updated successfully` };
    } catch (error) {
        return { success: false, message: `Failed to update game ${type}: ${error instanceof Error ? error.message : "Unknown error"}` };
    }
}

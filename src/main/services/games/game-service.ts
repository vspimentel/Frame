import { Activity, Game, GameUnlisted, Review } from "../../database/schema";
import { getConfig } from "../config-service";
import { getGame, getGames as getGamesDB, saveGame, updateGame } from "../../database/services/game-db-service";
import pLimit from "p-limit";
import path from "node:path";
import fsSync from "fs";
import fs from "node:fs/promises";
import { eq } from "drizzle-orm";
import { validators } from "../../actions/general";
import { GameDetails, GameFile, GameFolder } from "../../types/game";
import { IGDBExtras, IGDBGameDetails, IGDBTimeToBeat } from "../../types/igdb";
import { readSafeCache } from "../cache-service";
import { getGameExtras, getGameTimeToBeat, getGameInfo as getIGDBGameInfo, pickBestMatch, searchGames } from "./igdb-service";
import { getImage, getImageDimensions } from "../../utils/common";
import { getActivities, updateActivity } from "../../database/services/activity-db-service";
import { deleteGameUnlisted, getGameUnlisted } from "../../database/services/game-unlisted-db-service";
import { getReview, getReviewsForMedia, updateReview } from "../../database/services/review-db-service";
import { DownloadSource, ResultResponse } from "../../types/common";
import { parseCompressedFileVol } from "../metadata-service";

export async function getGames(update?: boolean): Promise<Game[]> {
    const IGDB_CLIENT_ID = getConfig().igdbClientId;

    if (!IGDB_CLIENT_ID) return getGamesDB();

    const games = getGamesDB();
    if (games.length == 0 || update) return getGamesFromFolder();
    else return games;
}

export async function getGameDetails(id: number): Promise<GameDetails | undefined> {
    let game = getGame(eq(Game.id, id));

    if (!game) return undefined;
    if (game.root && game.folder && !game.target) {
        try {
            await readGameFiles(game);
            game = getGame(eq(Game.id, id)) ?? game;
        } catch (error) {
            console.warn("Could not detect game files:", error);
        }
    }

    const myReviews = getReviewsForMedia(id, game.igdbId || game.id);

    if (!game.igdbId) return {
        game,
        myReviews,
        files: [],
    }

    const igdbId = game.igdbId;

    const [igdbExtras, timeToBeat] = await Promise.all([
        (await readSafeCache<IGDBExtras>("game-extras", String(igdbId))) ?? await getGameExtras(igdbId),
        (await readSafeCache<IGDBTimeToBeat>("game-time-to-beat", String(igdbId))) ?? await getGameTimeToBeat(igdbId),
    ]);

    const recommendations = (igdbExtras?.similar_games?.slice(0, 10) ?? []).map((recommendation) => {
        const existingGame = getGame(eq(Game.igdbId, recommendation.id));
        if (existingGame) recommendation.library_id = existingGame.id;
        return recommendation;
    });

    const gallery = [...(igdbExtras?.screenshots ?? [])];

    return {
        game: game,
        files: [],
        myReviews: myReviews,
        timeToBeat: timeToBeat,
        gallery: gallery,
        similar: recommendations,
    };
}

async function getGamesFromFolder(): Promise<Game[]> {
    const gameFolders = await getGameFolders();
    const limit = pLimit(5);

    await Promise.all(
        gameFolders.map((folder) =>
            limit(async () => {
                try { if (!getGame(eq(Game.folder, folder))) await addGame(folder); }
                catch (error) { console.error(`Failed to process game folder "${folder}":`, error); }
            }),
        ),
    );

    return getGamesDB();
}

async function getGameFolders(): Promise<string[]> {
    const GAMES_FOLDER = getConfig().gamesFolder;

    if (!GAMES_FOLDER) return [];

    const entries = await fs.readdir(GAMES_FOLDER, {
        withFileTypes: true,
    });

    return entries
        .filter((entry) => entry.isDirectory())
        .map((entry) => entry.name);
}

export function formatGameFolder(folder: string, root?: string | null): GameFolder | undefined {
    const GAMES_FOLDER = getConfig().gamesFolder;

    const folderPath = path.join(root || GAMES_FOLDER, folder);

    if (!validators["game"](folderPath)) return undefined;

    let files: string[];
    try {
        files = fsSync.readdirSync(folderPath, { withFileTypes: true })
            .filter((entry) => entry.isFile())
            .map((entry) => entry.name);
    } catch {
        return undefined;
    }

    const withExtension = (extensions: string[]) =>
        files.filter((file) => extensions.includes(path.extname(file).toLowerCase()));


    return {
        path: folderPath,
        root: root || GAMES_FOLDER,
        name: folder,
        files: files,
        torrentFiles: withExtension([".torrent"]),
    };
}

export async function getGameInfo(folderName?: string, igdbId?: number): Promise<IGDBGameDetails | undefined> {
    let movieInfo = await readSafeCache<IGDBGameDetails>("games", String(igdbId));

    if (igdbId && movieInfo && movieInfo.id !== igdbId) movieInfo = undefined;

    if (!movieInfo) {
        if (igdbId) {
            movieInfo = await getIGDBGameInfo(igdbId);
        } else if (folderName) {
            const results = await searchGames(folderName);
            const pick = pickBestMatch(folderName, results);
            if (results.length > 0) movieInfo = await getIGDBGameInfo(pick!.id);
        }
    }

    return movieInfo;
}

export async function formatGameInfo(gameInfo?: IGDBGameDetails): Promise<Partial<Game>> {
    let poster: string | undefined;
    let posterDimensions: { width: number; height: number } | undefined;
    let backdrop: string | undefined;
    let backdropDimensions: { width: number; height: number } | undefined;

    if (gameInfo?.cover.image_id) {
        try {
            poster = (await getImage(`https://images.igdb.com/igdb/image/upload/t_1080p/${gameInfo.cover.image_id}.jpg`, "games"));
            posterDimensions = await getImageDimensions(`https://images.igdb.com/igdb/image/upload/t_1080p/${gameInfo.cover.image_id}.jpg`);
        }
        catch (error) {
            console.warn("Failed to fetch movie poster:", error);
        }
    }

    const filteredArtworks = gameInfo?.artworks && gameInfo.artworks.length > 0
        ? gameInfo?.artworks?.filter((artwork) => !artwork.image_type || !artwork.image_type.name.toLowerCase().includes("game logo"))
        : undefined;

    if (filteredArtworks && filteredArtworks.length > 0) {
        try {
            backdrop = (await getImage(`https://images.igdb.com/igdb/image/upload/t_1080p/${filteredArtworks[0].image_id}.jpg`, "games"));
            backdropDimensions = await getImageDimensions(`https://images.igdb.com/igdb/image/upload/t_1080p/${filteredArtworks[0].image_id}.jpg`);
        }
        catch (error) {
            console.warn("Failed to fetch movie backdrop:", error);
        }
    }

    const steamId = gameInfo?.external_games ? gameInfo.external_games.find((game) => game.external_game_source.name.toLowerCase() === "steam")?.uid : undefined;
    const releaseDate = gameInfo?.first_release_date ? new Date(gameInfo.first_release_date * 1000).toISOString().split("T")[0] : undefined;
    const developers = gameInfo?.involved_companies ? gameInfo.involved_companies.filter((company) => company.developer).map((company) => company.company.name) : undefined;

    return {
        igdbId: gameInfo?.id,
        steamId: steamId ? parseInt(steamId) : undefined,
        title: gameInfo?.name,
        overview: gameInfo?.summary,
        releaseDate: releaseDate,
        poster: poster,
        originalPoster: JSON.stringify({
            url: gameInfo?.cover.image_id ? `https://images.igdb.com/igdb/image/upload/t_1080p/${gameInfo.cover.image_id}.jpg` : undefined,
            width: posterDimensions?.width,
            height: posterDimensions?.height,
        }),
        posterFilename: gameInfo?.cover.image_id ? `${gameInfo.cover.image_id}.jpg` : undefined,
        backdrop: backdrop,
        originalBackdrop: JSON.stringify({
            url: filteredArtworks && filteredArtworks.length > 0 ? `https://images.igdb.com/igdb/image/upload/t_1080p/${filteredArtworks[0].image_id}.jpg` : undefined,
            width: backdropDimensions?.width,
            height: backdropDimensions?.height,
        }),
        backdropFilename: filteredArtworks && filteredArtworks.length > 0 ? `${filteredArtworks[0].image_id}.jpg` : undefined,
        genres: JSON.stringify(gameInfo?.genres || []),
        developers: JSON.stringify(developers || []),
    };
}

export async function getGameMetadata(folder: GameFolder): Promise<Partial<Game>> {
    const sources: DownloadSource[] = folder.torrentFiles.map((source) => ({ type: "torrent", source }));

    const filesize = folder.files.reduce((total, file) => {
        const filePath = path.join(folder!.path, file);
        try {
            const stats = fsSync.statSync(filePath);
            return total + stats.size;
        } catch {
            return total;
        }
    }, 0);

    return {
        folder: folder.name,
        root: folder.root,
        sources: JSON.stringify(sources),
        filesize: filesize,
    };
}

export async function addGame(folderPath?: string, igdbId?: number): Promise<Game> {
    const GAMES_FOLDER = getConfig().gamesFolder;

    let root: string | undefined;
    let folderName: string | undefined;

    if (folderPath && path.isAbsolute(folderPath)) {
        root = path.dirname(folderPath);
        folderName = path.basename(folderPath);
    } else if (folderPath) {
        root = GAMES_FOLDER;
        folderName = folderPath;
    }

    let folder: GameFolder | undefined;

    if (folderPath) {
        folder = formatGameFolder(folderName!, root);
        if (!folder) throw new Error("Invalid game folder: it must exist and contain at least one file.");
    }

    if (!folder && !igdbId) {
        throw new Error("A valid folder or a IGDB ID is required.");
    }

    const gameInfo = await getGameInfo(folder?.name || "", igdbId);

    const gameData = await formatGameInfo(gameInfo);

    const sameGame = gameInfo?.id ? getGame(eq(Game.igdbId, gameInfo.id)) : undefined;

    let newGame: Game | undefined;
    if (!folder) {
        if (sameGame) throw new Error("This game is already in your library.");
        newGame = saveGame(gameData);
    } else {
        const metadata = await getGameMetadata(folder);
        const gameDataWithMetadata = { ...gameData, ...metadata };

        if (sameGame && !sameGame.folder) {
            const updated = updateGame(sameGame.id, gameDataWithMetadata);
            if (updated) return updated;
        }

        newGame = saveGame(gameDataWithMetadata);
    }

    if (folder) await readGameFiles(newGame);

    if (newGame.igdbId) await updateActivities(newGame);

    return newGame;
}

export async function readGameFiles(game: Game): Promise<void> {
    const files = await getGameFiles(game.id);
    const candidates: GameFile[] = [];
    const folders: GameFile[] = [];
    const evidence: string[] = [];
    const ignored = /(^|[\\/_. -])(update|patch|dlc|redist|crack)([\\/_. -]|$)/i;

    async function inspect(items: GameFile[], parentFolder?: GameFile): Promise<void> {
        for (const item of items) {
            if (ignored.test(item.name)) continue;
            evidence.push(path.relative(path.resolve(game.root!, game.folder!), item.path));
            if (item.isDirectory) {
                const children = await getGameFiles(game.id, item.path);
                if (!parentFolder && children.some((child) => /^(ps3_game|ps4|usrdir)$/i.test(child.name))) folders.push(item);
                await inspect(children, parentFolder || item);
            } else {
                candidates.push(item);
                if (parentFolder && /\.(exe|elf|self)$/i.test(item.name) && !/^(setup|install)/i.test(item.name) && !folders.includes(parentFolder)) {
                    folders.push(parentFolder);
                }
            }
        }
    }
    await inspect(files);
    const installer = candidates.find((file) => /^(setup|install|installer)([_. -]|$)/i.test(file.name) && /\.(exe|msi)$/i.test(file.name))
        ?? candidates.find((file) => /\.pkg$/i.test(file.name));
    const disc = candidates.find((file) => /\.(iso|chd|cue)$/i.test(file.name));
    const archive = candidates.filter((file) => /\.(rar|zip|7z)$/i.test(file.name) || file.type === "Files group")
        .sort((a, b) => b.size - a.size)[0];
    const rootGameFiles = candidates.some((file) => path.dirname(file.path) === path.resolve(game.root!, game.folder!) &&
        /\.(exe|elf|self)$/i.test(file.name) && !/^(setup|install)/i.test(file.name));
    const rootFolder: GameFile | undefined = rootGameFiles ? {
        name: game.folder!, path: path.resolve(game.root!, game.folder!), extension: "", isDirectory: true, size: 0, type: "Directory"
    } : undefined;
    const target = installer ?? disc ?? folders[0] ?? rootFolder ?? archive;
    const hints = evidence.join("\n");
    const platform = /ps4|\bcusa\d{5}\b/i.test(hints) ? "PS4"
        : /ps3|\b(?:blus|bles|bcus|bces)\d{5}\b/i.test(hints) ? "PS3"
            : /ps2|\b(?:slus|sles|scus|sces)\d{5}\b/i.test(hints) ? "PS2"
                : /ps1|\b(?:slps|scps)\d{5}\b/i.test(hints) ? "PS1" : "PC";
    let keepTarget = false;
    if (game.target) {
        try {
            const saved = JSON.parse(game.target) as GameFile;
            await fs.stat(saved.archivePath || saved.path);
            keepTarget = true;
        } catch { /* Select a new target when the saved file is missing. */ }
    }
    updateGame(game.id, { platform, ...(!keepTarget ? { target: target ? JSON.stringify(target) : null } : {}) });
}

export async function updateActivities(game: Game): Promise<void> {
    const activities = getActivities(eq(Activity.mediaApiId, game.igdbId!));
    if (activities.length > 0) {
        const movieUnlisted = getGameUnlisted(eq(GameUnlisted.id, activities[0].mediaId));

        if (movieUnlisted) deleteGameUnlisted(movieUnlisted.id);

        const sortedActivities = activities.sort(
            (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime(),
        );

        let latestReview: Review | undefined;

        for (const activity of sortedActivities) {
            updateActivity(activity.id, {
                mediaId: game.id,
                mediaApiId: game.igdbId,
            });
            if (activity.reviewId) {
                const review = getReview(eq(Review.id, activity.reviewId));
                if (review) {
                    updateReview(review.id, { mediaId: game.id });
                    latestReview = review;
                }
            }
        }

        if (latestReview) {
            updateGame(game.id, { rating: latestReview.rating });
        }
    }
}

export function groupCompressedFiles(files: GameFile[]): GameFile[] {
    let newFileList: GameFile[] = [];

    for (const file of files) {
        const volume = parseCompressedFileVol(file.path);

        if (!volume) {
            newFileList.push(file);
            continue;
        }
        const groupName = volume.name || path.basename(volume.path);
        const existing = newFileList.find((f) => f.type === "Files group" && f.name.toLowerCase() === groupName.toLowerCase() && f.extension === volume.extension);

        if (existing) {
            existing.size += file.size;
            existing.parts = existing.parts
                ? [...existing.parts, volume.index].sort((a, b) => a - b)
                : [volume.index];
            if (volume.index === 1) existing.path = file.path;
        } else {
            newFileList.push({
                name: groupName,
                extension: volume.extension,
                isDirectory: false,
                path: volume.index === 1 ? file.path : volume.path,
                size: file.size,
                type: "Files group",
                parts: [volume.index],
            });
        }
    }

    for (const group of newFileList.filter((file) => file.type === "Files group" && file.extension.toLowerCase() === "rar" && !file.parts?.includes(1))) {
        const first = newFileList.find((file) => file.type === "File" && file.name.toLowerCase() === group.name.toLowerCase());
        if (first) {
            group.path = first.path;
            group.size += first.size;
            group.parts = [1, ...(group.parts || [])].sort((a, b) => a - b);
            newFileList = newFileList.filter((file) => file !== first);
        }
    }
    return newFileList.map((file) => {
        if (file.type === "Files group" && file.parts) {
            const missingParts = [];

            for (let i = 1; i <= Math.max(...file.parts); i++) {
                if (!file.parts.includes(i)) missingParts.push(i);
            }

            if (missingParts.length > 0) file.warning = `Missing parts: ${missingParts.join(", ")}`;
        }
        return file;
    })
}

export async function getGameFiles(gameId: number, relativePath = ""): Promise<GameFile[]> {
    const game = getGame(eq(Game.id, gameId));

    if (!game) throw new Error("Game not found.");

    if (!game.folder || !game.root) throw new Error("Game folder information is missing.");

    const gameRoot = path.resolve(game.root, game.folder);
    const folderPath = path.resolve(gameRoot, relativePath);
    const relative = path.relative(gameRoot, folderPath);
    if (relative === ".." || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative)) throw new Error("Invalid relative path.");

    const entries = await fs.readdir(folderPath, { withFileTypes: true });

    const ignore = [
        "desktop.ini",
    ]

    const files: GameFile[] = entries.map((entry) => {
        const filePath = path.join(folderPath, entry.name);
        const stats = fsSync.statSync(filePath);

        if (ignore.includes(entry.name)) return null;

        return {
            name: entry.name,
            extension: path.extname(entry.name),
            isDirectory: entry.isDirectory(),
            size: stats.size,
            fileCount: entry.isDirectory() ? countDirectoryFiles(filePath) : undefined,
            path: filePath,
            type: entry.isDirectory() ? "Directory" : "File",
        };
    }).filter(Boolean) as GameFile[];

    const groupedFiles = groupCompressedFiles(files);

    return groupedFiles;
}

function countDirectoryFiles(directory: string): number | undefined {
    try {
        return fsSync.readdirSync(directory, { withFileTypes: true }).filter((child) => child.isFile() && child.name !== "desktop.ini").length;
    } catch {
        return undefined;
    }
}

export function getGamePath(gameId: number, filePath: string): string {
    const game = getGame(eq(Game.id, gameId));

    if (!game?.root || !game.folder) throw new Error("Game folder information is missing.");

    const root = path.resolve(game.root, game.folder);
    const target = path.resolve(root, filePath);

    return target;
}

export async function copyGameFile(gameId: number, source: string, destination: string): Promise<ResultResponse> {
    try {
        let from = getGamePath(gameId, source);
        const target = path.join(destination, path.basename(from));
        const relative = path.relative(from, target);

        if (!relative || (!relative.startsWith(`..${path.sep}`) && relative !== ".." && !path.isAbsolute(relative))) throw new Error("Cannot copy into the source folder.");

        if (!(await fs.stat(destination)).isDirectory()) throw new Error("Choose an existing destination folder.");

        try {
            await fs.lstat(target); throw new Error("An item with this name already exists at the destination.");
        } catch (error) {
            if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
        }

        await fs.cp(from, target, { recursive: true, force: false, errorOnExist: true });

        return { success: true, message: "Target copied successfully." };
    } catch (error) {
        return { success: false, message: error instanceof Error ? error.message : "Could not copy the target." };
    }
}

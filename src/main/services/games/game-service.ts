import { Activity, Game, GameUnlisted, Review } from "../../database/schema";
import { getConfig } from "../config-service";
import { getGame, getGames as getGamesDB, saveGame, updateGame } from "../../database/services/game-db-service";
import pLimit from "p-limit";
import path from "node:path";
import fs from "fs";
import { eq } from "drizzle-orm";
import { validators } from "../../actions/general";
import { GameFolder } from "../../types/game";
import { IGDBGameDetails } from "../../types/igdb";
import { readSafeCache } from "../cache-service";
import { getGameInfo as getIGDBGameInfo, pickBestMatch, searchGames } from "./igdb-service";
import { getImage, getImageDimensions } from "../../utils/common";
import { getActivities, updateActivity } from "../../database/services/activity-db-service";
import { deleteGameUnlisted, getGameUnlisted } from "../../database/services/game-unlisted-db-service";
import { getReview, updateReview } from "../../database/services/review-db-service";
import { DownloadSource } from "../../types/common";

export async function getGames(update?: boolean): Promise<Game[]> {
    const IGDB_CLIENT_ID = getConfig().igdbClientId;

    if (!IGDB_CLIENT_ID) return getGamesDB();

    const games = getGamesDB();
    if (games.length == 0 || update) return getGamesFromFolder();
    else return games;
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

    const entries = await fs.promises.readdir(GAMES_FOLDER, {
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
        files = fs.readdirSync(folderPath, { withFileTypes: true })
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

    if (gameInfo?.artworks && gameInfo.artworks.length > 0) {
        try {
            backdrop = (await getImage(`https://images.igdb.com/igdb/image/upload/t_1080p/${gameInfo.artworks[0].image_id}.jpg`, "games"));
            backdropDimensions = await getImageDimensions(`https://images.igdb.com/igdb/image/upload/t_1080p/${gameInfo.artworks[0].image_id}.jpg`);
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
            url: gameInfo?.artworks && gameInfo.artworks.length > 0 ? `https://images.igdb.com/igdb/image/upload/t_1080p/${gameInfo.artworks[0].image_id}.jpg` : undefined,
            width: backdropDimensions?.width,
            height: backdropDimensions?.height,
        }),
        backdropFilename: gameInfo?.artworks && gameInfo.artworks.length > 0 ? `${gameInfo.artworks[0].image_id}.jpg` : undefined,
        genres: JSON.stringify(gameInfo?.genres || []),
        developers: JSON.stringify(developers || []),
    };
}

export async function getGameMetadata(folder: GameFolder, originalLanguage?: string): Promise<Partial<Game>> {
    const sources: DownloadSource[] = folder.torrentFiles.map((source) => ({ type: "torrent", source }));

    const filesize = folder.files.reduce((total, file) => {
        const filePath = path.join(folder!.path, file);
        try { const stats = fs.statSync(filePath); return total + stats.size; }
        catch { return total; }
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

    if (newGame.igdbId) await updateActivities(newGame);

    return newGame;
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
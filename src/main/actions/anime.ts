import path from "node:path";
import { copyFile } from "node:fs/promises";
import { and, eq } from "drizzle-orm";
import { Anime } from "../database/schema/anime";
import { getAnime, updateAnime } from "../database/services/anime-db-service";
import { cacheRoot } from "../services/cache-service";
import { getImage } from "../utils/common";
import { ensureDirectory, pathToCacheURL } from "../utils/common";
import { IMAGE_EXTENSIONS } from "../utils/constants";
import { ResultResponse } from "../types/common";
import { addAnimeEpisodes, addAnimeMovie, formatAnimeInfo } from "../services/anime/anime-service";
import { getAnilistDetails } from "../services/anime/anilist-service";
import { deleteEpisodes } from "../database/services/episode-db-service";
import { Episode } from "../database/schema/episodes";
import { getEpisodes, updateEpisode } from "../database/services/episode-db-service";
import { trackVLC } from "../services/metadata-service";
import { getAnilistUser, getLatestListActivity, markEpisodeWatched } from "../services/anime/anilist-auth-service";
import { getLastActivity, saveActivity, updateActivity } from "../database/services/activity-db-service";
import { spawn } from "node:child_process";
import crypto from "node:crypto";
import { getFreePort } from "../utils/common";
import { ipcWebContentsSend } from "../utils/electron";
import { getConfig } from "../services/config-service";
import { BrowserWindow } from "electron";
import { Activity } from "../database/schema/activity";
import { AnilistActivity } from "../types/anilist";

const config = getConfig();

const VLC_PATH = config.VLCPath;

const MERGE_TIME = 3600 * 12;

export async function playAnimeEpisode(parent: BrowserWindow, animeId: number, episodeId: number): Promise<ResultResponse> {
    const anime = getAnime(eq(Anime.id, animeId));
    const episode = getEpisodes(eq(Episode.id, episodeId)).find((item) => item.mediaId === animeId && item.type === "anime");

    if (!anime || !episode) {
        return { success: false, message: "Anime episode not found." };
    }


    if (!anime.root || !anime.folder || !episode.filename) {
        return { success: false, message: "Episode video file or anime folder is not set." };
    }

    const root = path.resolve(anime.root);
    const filePath = path.resolve(root, anime.folder, episode.filename);

    if (!filePath.startsWith(root + path.sep)) {
        return { success: false, message: "Invalid episode file path." };
    }

    const startTime = episode.lastPlaytime || 0;
    const port = await getFreePort();
    const password = crypto.randomUUID();

    const args = [
        filePath,
        "--no-one-instance",
        "--play-and-exit",
        "--extraintf=http",
        "--http-host=localhost",
        `--http-port=${port}`,
        `--http-password=${password}`,
        `--start-time=${startTime}`,
    ];

    try {
        const vlc = spawn(VLC_PATH, args, { stdio: "ignore" });

        vlc.once("error", (error) => console.error("Failed to start VLC:", error));

        let lastSave = 0;
        trackVLC(vlc, port, password, startTime, (time, length) => {
            if (Date.now() - lastSave > 1000 && length > 0) {
                lastSave = Date.now();
                updateEpisode(episode.id, { lastPlaytime: time });
            }
        }).then((result) => {
            updateEpisode(episode.id, { lastPlaytime: result.finished ? 0 : result.lastTime });
            ipcWebContentsSend("animeEpisodeClosed", parent.webContents, result);
        });
        return { success: true };
    } catch (error) {
        return { success: false, message: `Failed to play anime episode: ${error instanceof Error ? error.message : "Unknown error"}` };
    }
}

export async function markAnimeEpisodeWatched(animeId: number, episodeId: number): Promise<ResultResponse> {
    const anime = getAnime(eq(Anime.id, animeId));
    const episode = getEpisodes(eq(Episode.id, episodeId)).find((item) => item.mediaId === animeId && item.type === "anime");
    const userId = (await getAnilistUser())?.id;

    if (!anime || !episode) {
        return { success: false, message: "Anime episode not found." };
    }

    const now = new Date().toISOString();
    updateEpisode(episode.id, { lastPlaytime: 0, lastWatched: now });

    updateAnime(animeId, { episodesWatched: anime.episodesWatched + 1, lastWatched: now });

    let anilistActivity: AnilistActivity | null = null;

    if (anime.anilistId && anime.episodes && episode.number && userId) {
        try {
            await markEpisodeWatched(anime.anilistId, episode.number, anime.episodes);
            anilistActivity = await getLatestListActivity(userId);
        }
        catch (error) {
            console.error("Failed to update AniList episode progress:", error);
        }
    }

    const episodeWatched = {
        id: episode.id,
        title: episode.title,
        number: episode.number,
    }

    const lastActivity = getLastActivity(and(
        eq(Activity.kind, "episodes-watched"),
        eq(Activity.category, "anime")
    ));

    if (lastActivity && lastActivity.mediaId === animeId) {
        const lastTimestamp = new Date(lastActivity.timestamp).getTime();
        const nowTimestamp = new Date(now).getTime();

        if (nowTimestamp - lastTimestamp < MERGE_TIME * 1000) {
            const existingEpisodes = lastActivity.episodes ? JSON.parse(lastActivity.episodes) : [];
            existingEpisodes.push(episodeWatched);
            updateActivity(lastActivity.id, { episodes: JSON.stringify(existingEpisodes), timestamp: now });
            return { success: true, message: "Episode progress saved." };
        }
    }

    saveActivity({
        mediaId: animeId,
        mediaApiId: anime.anilistId,
        kind: "episodes-watched",
        category: "anime",
        anilistId: anilistActivity?.id,
        title: `${anime.title || anime.folder}`,
        timestamp: now,
        episodes: JSON.stringify([episodeWatched]),
    });

    return { success: true, message: "Episode progress saved." };
}

type AnimeImageType = "poster" | "backdrop";

export async function changeAnimeImage(animeId: number, imagePath: string, type: AnimeImageType): Promise<ResultResponse> {
    if (type !== "poster" && type !== "backdrop") {
        return { success: false, message: "Invalid anime image type" };
    }

    if (!getAnime(eq(Anime.id, animeId))) {
        return { success: false, message: "Anime not found" };
    }

    const imageUrl = /^https?:\/\//i.test(imagePath)
        ? imagePath
        : `https://image.tmdb.org/t/p/original${imagePath}`;

    try {
        const image = await getImage(imageUrl, "anime");
        updateAnime(animeId, { [type]: image, [`${type}Filename`]: imagePath });
        return { success: true, message: `Anime ${type} updated successfully` };
    } catch (error) {
        return { success: false, message: `Failed to update anime ${type}: ${error instanceof Error ? error.message : "Unknown error"}` };
    }
}

export async function changeAnime(animeId: number, anilistId: number): Promise<ResultResponse> {
    const anime = getAnime(eq(Anime.id, animeId));

    if (!anime) return { success: false, message: "Anime not found" };

    const animeInfo = await getAnilistDetails([anilistId]);

    const animeDetails = animeInfo.get(anilistId);

    if (!animeDetails) return { success: false, message: `Failed to retrieve anime info for ID ${anilistId}` };

    const animeData = await formatAnimeInfo(animeDetails, anime?.folder || undefined,);
    const cacheKey = (anime?.folder || animeDetails?.id?.toString() || "unknown").trim().toLowerCase();

    const updatedAnime = updateAnime(animeId, { ...animeData, cacheKey, metadataRead: 0 });

    if (!updatedAnime) return { success: false, message: "Failed to update anime" };

    const deletedEpisodes = deleteEpisodes(eq(Episode.mediaId, animeId));

    if (deletedEpisodes <= 0) return { success: false, message: "Failed to delete existing episodes" };

    if (updatedAnime.format === "MOVIE") {
        await addAnimeMovie(updatedAnime);
    } else {
        await addAnimeEpisodes(updatedAnime);
    }

    return { success: true, message: "Anime updated successfully" };
}

export async function changeAnimeTMDBId(animeId: number, tmdbId: number, title: string): Promise<ResultResponse> {
    const anime = getAnime(eq(Anime.id, animeId));

    if (!anime) return { success: false, message: "Anime not found" };

    const updatedAnime = updateAnime(animeId, { tmdbId, tmdbTitle: title });

    if (!updatedAnime) return { success: false, message: "Failed to update anime TMDB ID" };

    return { success: true, message: "Anime updated successfully" };
}

export async function selectLocalAnimeImage(animeId: number, sourcePath: string, type: AnimeImageType): Promise<ResultResponse> {
    if (type !== "poster" && type !== "backdrop") {
        return { success: false, message: "Invalid anime image type" };
    }

    if (!getAnime(eq(Anime.id, animeId))) {
        return { success: false, message: "Anime not found" };
    }

    const sourceFilePath = path.resolve(sourcePath);
    const extension = path.extname(sourceFilePath).toLowerCase();
    if (!IMAGE_EXTENSIONS.includes(extension)) {
        return { success: false, message: "Unsupported image file format" };
    }

    const directory = path.join(cacheRoot(), "images", "anime");
    const filename = `${animeId}-${type}-${path.basename(sourceFilePath)}`;
    const destination = path.join(directory, filename);

    try {
        await ensureDirectory(directory);
        await copyFile(sourceFilePath, destination);
        updateAnime(animeId, { [type]: pathToCacheURL(destination), [`${type}Filename`]: filename });
        return { success: true, message: `Anime ${type} updated successfully` };
    } catch (error) {
        return { success: false, message: `Failed to update anime ${type}: ${error instanceof Error ? error.message : "Unknown error"}` };
    }
}

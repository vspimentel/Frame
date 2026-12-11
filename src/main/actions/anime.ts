import path from "node:path";
import { copyFile, stat } from "node:fs/promises";
import { and, eq } from "drizzle-orm";
import { Anime } from "../database/schema/anime";
import { deleteAnime, getAnime, updateAnime } from "../database/services/anime-db-service";
import { cacheRoot } from "../services/cache-service";
import { getImage } from "../utils/common";
import { ensureDirectory, pathToCacheURL } from "../utils/common";
import { IMAGE_EXTENSIONS } from "../utils/constants";
import { ResultResponse, SubtitleFile, VideoMetadata } from "../types/common";
import { addAnime, addAnimeEpisodes, addAnimeMovie, formatAnimeFolder, formatAnimeInfo } from "../services/anime/anime-service";
import { getAnilistDetails } from "../services/anime/anilist-service";
import { deleteEpisodes, getEpisode, saveEpisodes } from "../database/services/episode-db-service";
import { Episode, NewEpisode } from "../database/schema/episodes";
import { getEpisodes, updateEpisode } from "../database/services/episode-db-service";
import { getVideoMetadata, trackVLC } from "../services/metadata-service";
import { getAnilistUser, getLatestListActivity, updateProgress } from "../services/anime/anilist-auth-service";
import { getActivities, getLastActivity, saveActivity, updateActivity } from "../database/services/activity-db-service";
import { spawn } from "node:child_process";
import crypto from "node:crypto";
import { getFreePort } from "../utils/common";
import { ipcWebContentsSend } from "../utils/electron";
import { getConfig } from "../services/config-service";
import { BrowserWindow } from "electron";
import { Activity } from "../database/schema/activity";
import { AnilistActivity } from "../types/anilist";
import { ActivityEpisode, EpisodeFileIndex, LocalEpisode, SourceGroupData, SourceLocalData, SourceSeasonData } from "../types/episodes";
import { TMDBEpisode } from "../types/tmdb";
import { AnimeFolder } from "../types/anime";
import { buildEpisodeFileIndex, findEpisodeFile, findSubtitleFiles } from "../services/tv/episode-service";
import { getTvShowEpisodeGroup, getTvShowEpisodes } from "../services/tv/tv-service";
import langs from "langs";
import { saveAnimeUnlisted } from "../database/services/anime-unlisted-db-service";
import { updateReview } from "../database/services/review-db-service";

const config = getConfig();

const VLC_PATH = config.VLCPath;

const MERGE_TIME = 3600 * 12;

export async function playAnimeEpisode(parent: BrowserWindow, animeId: number, episodeId: number, subtitle: string, audio: string, continuePlaying: boolean): Promise<ResultResponse> {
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

    const startTime = continuePlaying ? episode.lastPlaytime || 0 : 0;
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

    if (audio !== "und" && audio !== "") {
        const audioCode = langs.where("1", audio)?.["2B"] || audio;
        args.push(`--audio-language=${audioCode}`);
    }

    args.push("--no-sub-autodetect-file");

    if (subtitle.includes('.')) {
        const subtitleFilePath = anime.subtitleFolder
            ? path.resolve(anime.root, anime.subtitleFolder, subtitle)
            : path.resolve(anime.root, anime.folder, subtitle);
        if (!subtitleFilePath.startsWith(root + path.sep)) {
            return { success: false, message: "Invalid subtitle file path" };
        }
        args.push(`--sub-file=${subtitleFilePath}`);
    } else if (subtitle !== "und" && subtitle !== "none") {
        const subtitlesCode = langs.where("1", subtitle)?.["2B"] || subtitle;
        args.push(`--sub-language=${subtitlesCode}`);
    }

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

export async function updateAnimeFiles(animeId: number): Promise<ResultResponse> {
    const anime = getAnime(eq(Anime.id, animeId));
    const episodes = getEpisodes(and(
        eq(Episode.type, "anime"),
        eq(Episode.mediaId, animeId)
    ));

    if (!anime) {
        return { success: false, message: "Anime not found" };
    }

    try {
        if (!anime.folder || !anime.root) {
            return { success: false, message: "Anime folder or root is not set" };
        }
        await stat(path.join(anime.root, anime.folder));
    } catch (error) {
        const sources = JSON.parse(anime.sources || "[]");
        sources.filter((source: any) => source.type !== "torrent")
        updateAnime(animeId, {
            folder: null,
            root: null,
            sources: JSON.stringify(sources),
            metadataRead: 0,
        });
        episodes.forEach((episode) => {
            updateEpisode(episode.id, {
                filename: null,
                filesize: null,
                resolution: "{}",
                videoCodec: null,
                audioCodecs: "[]",
                audioLanguages: "[]",
                subtitleLanguages: "[]",
                subtitleFiles: "[]",
                ohash: null,
                lastPlaytime: null,
            });
        })
        return { success: false, message: error instanceof Error ? error.message : "Anime folder not found" };
    }

    const folder = formatAnimeFolder(anime.folder, anime.root);

    if (!folder) return { success: false, message: "Invalid anime folder" };

    deleteEpisodes(and(
        eq(Episode.type, "anime"),
        eq(Episode.mediaId, animeId)
    ));
    updateAnime(animeId, { metadataRead: 0 });

    if (anime.format === "MOVIE") {
        await addAnimeMovie(anime);
    } else {
        await addAnimeEpisodes(anime);
    }

    return { success: true, message: "Movie data updated successfully" };
}

function computeProgress(anime: Anime, episodeNumber: number) {
    const total = anime.episodes ?? Infinity;
    const finished = episodeNumber >= total;

    return {
        status: (finished ? "completed" : (anime.status || "watching")),
        progress: episodeNumber,
        repeat: finished && anime.status === "rewatching" ? anime.repeated + 1 : anime.repeated,
    };
}

export async function markAnimeEpisodeWatched(animeId: number, episodeId: number, tracking: boolean): Promise<ResultResponse> {
    const anime = getAnime(eq(Anime.id, animeId));
    const episode = getEpisodes(eq(Episode.id, episodeId)).find((item) => item.mediaId === animeId && item.type === "anime");

    if (!anime || !episode) {
        return { success: false, message: "Anime episode not found." };
    }

    let progressAnime = anime;
    if (tracking && anime.status === "completed") {
        progressAnime = { ...anime, status: "rewatching", episodesWatched: 0 };
    }

    const now = new Date().toISOString();
    updateEpisode(episode.id, { lastPlaytime: 0, lastWatched: now });

    const next = tracking && episode.number ? computeProgress(progressAnime, episode.number) : null;

    updateAnime(animeId, {
        lastWatched: now,
        ...(next && { status: next.status, episodesWatched: next.progress, repeat: next.repeat })
    });

    let anilistActivity: AnilistActivity | null = null;

    if (next && anime.anilistId) {
        try {
            await updateProgress(anime.anilistId, next);
            const userId = (await getAnilistUser())?.id;
            if (userId) {
                anilistActivity = await getLatestListActivity(userId);
            }
        }
        catch (error) {
            console.error("Failed to update AniList episode progress:", error);
            return { success: false, message: error instanceof Error ? error.message : "Failed to update AniList progress." };
        }
    }

    const episodeWatched = {
        id: episode.id,
        title: episode.title,
        number: episode.number,
    }

    const lastActivity = next ? getLastActivity(and(
        eq(Activity.kind, "episodes-watched"),
        eq(Activity.category, "anime")
    )) : null;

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

    const updatedAnime = updateAnime(animeId, { ...animeData, metadataRead: 0 });

    if (!updatedAnime) return { success: false, message: "Failed to update anime" };

    deleteEpisodes(eq(Episode.mediaId, animeId));

    if (updatedAnime.format === "MOVIE") {
        await addAnimeMovie(updatedAnime);
    } else {
        await addAnimeEpisodes(updatedAnime);
    }

    return { success: true, message: "Anime updated successfully" };
}

export async function changeAnimeTMDBId(animeId: number, tmdbId: number, title: string, type: string): Promise<ResultResponse> {
    const anime = getAnime(eq(Anime.id, animeId));

    if (!anime) return { success: false, message: "Anime not found" };

    const updatedAnime = updateAnime(animeId, {
        tmdbId,
        tmdbTitle: title,
        ...(anime.format === null && { format: type })
    });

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

async function formatTMDBEpisodes(anime: Anime, episodes: TMDBEpisode[]): Promise<NewEpisode[]> {
    let folder: AnimeFolder | undefined;
    if (anime.folder && anime.root) folder = formatAnimeFolder(anime.folder, anime.root);

    let episodeIndex: EpisodeFileIndex | undefined;
    let subtitleIndex: EpisodeFileIndex | undefined;
    if (folder) {
        episodeIndex = buildEpisodeFileIndex(folder.videoFiles);
        subtitleIndex = buildEpisodeFileIndex(folder.subtitleFiles);
    }

    const newEpisodes = await Promise.all(episodes.map(async (episode, index) => {
        let episodeFile: string | undefined;

        if (episodeIndex) {
            episodeFile = findEpisodeFile(episodeIndex, index + 1)[0];
        }

        let subtitleFiles: SubtitleFile[] = [];

        if (subtitleIndex && folder?.subtitleFolder) {
            subtitleFiles = findSubtitleFiles(subtitleIndex, index + 1, folder);
        }

        let thumbnail: string | undefined;
        if (episode.still_path) {
            try { thumbnail = (await getImage(`https://image.tmdb.org/t/p/w500${episode.still_path}`, "anime")); }
            catch (error) { console.warn("Failed to fetch anime thumbnail:", error); }
        }

        return {
            mediaId: anime.id,
            type: "anime",
            filename: episodeFile,
            subtitleFiles: JSON.stringify(subtitleFiles),
            title: episode.name,
            number: index + 1,
            duration: episode.runtime,
            description: episode.overview,
            airDate: episode.air_date,
            thumbnail: thumbnail,
        }
    }))

    if (folder?.subtitleFolder) {
        updateAnime(anime.id, {
            subtitleFolder: folder?.subtitleFolder,
            ...(!anime.anilistId && { episodes: newEpisodes.length }),
        });
    }
    return newEpisodes;
}

async function formatLocalEpisodeFiles(anime: Anime, episodes: LocalEpisode[]): Promise<NewEpisode[]> {
    let folder: AnimeFolder | undefined;

    if (anime.folder && anime.root) {
        folder = formatAnimeFolder(anime.folder, anime.root);
    }

    if (!folder) throw new Error("Invalid movie folder: it must exist and contain video files.");

    const newEpisodes = await Promise.all(episodes.map(async (episode) => {
        let metadata: VideoMetadata | undefined;

        try {
            metadata = await getVideoMetadata(folder.path, episode.file);
        } catch (error) {
            console.error(`Failed to read metadata for episode "${episode.file}" of anime "${anime.title || anime.folder}":`, error);
        }

        let subtitleIndex = buildEpisodeFileIndex(folder.subtitleFiles);

        let subtitleFiles: SubtitleFile[] = [];

        if (subtitleIndex && folder?.subtitleFolder) {
            subtitleFiles = findSubtitleFiles(subtitleIndex, episode.number, folder);
        }

        return {
            mediaId: anime.id,
            type: "anime",
            filename: episode.file,
            title: episode.title,
            number: episode.number,
            duration: metadata?.duration ? metadata.duration / 60 : undefined,
            subtitleFiles: JSON.stringify(subtitleFiles),
            filesize: metadata?.filesize,
            resolution: JSON.stringify(metadata?.resolution || {}),
            videoCodec: metadata?.videoCodec,
            audioCodecs: JSON.stringify(metadata?.audioCodecs || []),
            audioLanguages: JSON.stringify(metadata?.audioLanguages || []),
            subtitleLanguages: JSON.stringify(metadata?.subtitleLanguages || []),
            ohash: metadata?.ohash,
        }
    }));

    updateAnime(anime.id, {
        metadataRead: 1,
        subtitleFolder: folder?.subtitleFolder,
        ...(!anime.anilistId && { episodes: newEpisodes.length }),
    });

    return newEpisodes;
}
export async function changeAnimeEpisodeSource(animeId: number, data: string): Promise<ResultResponse> {
    const anime = getAnime(eq(Anime.id, animeId));

    if (!anime) return { success: false, message: "Anime not found" };

    deleteEpisodes(eq(Episode.mediaId, animeId));
    updateAnime(animeId, { metadataRead: 0 });

    const source = JSON.parse(data);
    let newEpisodes: NewEpisode[] = [];

    if (source && source.type === "season") {
        const seasonData = source as SourceSeasonData;
        const episodes = await getTvShowEpisodes(anime.tmdbId!, seasonData.season);
        const selectedEpisodeIds = new Set(seasonData.episodes);
        const selectedEpisodes = episodes.filter((ep) => selectedEpisodeIds.has(String(ep.id)));
        newEpisodes = await formatTMDBEpisodes(anime, selectedEpisodes);
        updateAnime(animeId, { seasonNumber: seasonData.season });
    } else if (source && source.type === "group") {
        const groupData = source as SourceGroupData;
        const group = await getTvShowEpisodeGroup(groupData.episodeGroup);
        const episodes = group.groups.find((g) => g.order === groupData.group)?.episodes || [];
        const selectedEpisodeIds = new Set(groupData.episodes);
        const selectedEpisodes = episodes.filter((ep) => selectedEpisodeIds.has(String(ep.id)));
        newEpisodes = await formatTMDBEpisodes(anime, selectedEpisodes);
        updateAnime(animeId, { seasonNumber: null });
    } else if (source && source.type === "local") {
        const localData = source as SourceLocalData;
        newEpisodes = await formatLocalEpisodeFiles(anime, localData.episodes);
        updateAnime(animeId, { seasonNumber: null });
    }

    try {
        saveEpisodes(newEpisodes);
        const activities = getActivities(eq(Activity.mediaApiId, anime.anilistId!));
        for (const activity of activities) {
            if (activity.kind === 'episodes-watched') {
                const episodes = JSON.parse(activity.episodes || '[]') as ActivityEpisode[];
                const newEpisodes = episodes.map((episode) => {
                    const episodeDB = getEpisode(and(
                        eq(Episode.mediaId, anime.id),
                        eq(Episode.number, episode.number)
                    ));
                    return {
                        id: episodeDB?.id,
                        number: episode.number,
                        title: episodeDB?.title,
                    }
                })
                updateActivity(activity.id, { episodes: JSON.stringify(newEpisodes) });
            }
        }

    } catch (error) {
        return { success: false, message: `Failed to save new episodes: ${error instanceof Error ? error.message : "Unknown error"}` };
    }

    return { success: true, message: "Anime episode source updated successfully" };
}

export async function addAnimeManually(anilistId: number, folderPath?: string): Promise<ResultResponse> {
    if (folderPath) {
        const folder = path.basename(folderPath);
        const root = path.dirname(folderPath);

        if (getAnime(and(eq(Anime.folder, folder), eq(Anime.root, root)))) {
            return { success: false, message: "This folder is already associated with another anime." };
        }
    }

    try {
        const details = await getAnilistDetails([anilistId]);
        await addAnime(folderPath, details.get(anilistId));
    } catch (error) {
        return { success: false, message: `Failed to add anime: ${(error as Error).message}` };
    }

    return { success: true, message: "Anime added successfully" };
}

export async function removeAnimeEntry(animeId: number): Promise<ResultResponse> {
    const anime = getAnime(eq(Anime.id, animeId));

    if (!anime) return { success: false, message: "Anime not found" };

    const activities = getActivities(and(
        eq(Activity.mediaId, anime.id),
        eq(Activity.mediaApiId, (anime.anilistId || anime.id))
    ));

    if (activities.length > 0) {
        const animeUnlisted = saveAnimeUnlisted({
            anilistId: anime.anilistId,
            title: anime.title,
            poster: anime.poster,
        });

        if (!animeUnlisted) {
            return { success: false, message: "Failed to save unlisted anime entry" };
        }

        for (const activity of activities) {
            updateActivity(activity.id, {
                mediaId: animeUnlisted.id,
                mediaApiId: animeUnlisted.anilistId || animeUnlisted.id,
            });
            if (activity.reviewId) {
                updateReview(activity.reviewId, { mediaId: animeUnlisted.id });
            }
        }
    }

    try {
        deleteEpisodes(and(
            eq(Episode.type, "anime"),
            eq(Episode.mediaId, anime.id)
        ));
        deleteAnime(animeId);
    } catch (error) {
        return { success: false, message: `Failed to remove anime entry: ${(error as Error).message}` };
    }

    return { success: true, message: "Anime entry removed successfully" };
}
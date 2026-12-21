import { and, eq, lte } from "drizzle-orm";
import { getVideoMetadata, saveFrame } from "../services/metadata-service";
import { DownloadSource, MediaListed, ResultResponse, VideoMetadata } from "../types/common";
import { mediaHandlers } from "../utils/handlers";
import { deleteEpisode as deleteEpisodeDB, deleteEpisodes, getEpisode, getEpisodes, saveEpisodes, updateEpisode } from "../database/services/episode-db-service";
import { Episode, NewEpisode } from "../database/schema/episodes";
import path from "node:path";
import { copyFile, stat } from "node:fs/promises";
import { cacheRoot } from "../services/cache-service";
import { getImage, pathToCacheURL } from "../utils/common";
import { IMAGE_EXTENSIONS, VIDEO_EXTENSIONS } from "../utils/constants";
import { deleteEpisodeGroup, getEpisodeGroup, getEpisodeGroups, saveEpisodeGroup, updateEpisodeGroup } from "../database/services/episode-group-db-service";
import { EpisodeGroup } from "../database/schema/episode-groups";
import { TvShow } from "../database/schema/tv-show";
import { deleteTvShow, getTvShow, updateTvShow } from "../database/services/tv-show-db-service";
import { addTvShow, addTvShowEpisodes, formatTvShowFolder, formatTvShowInfo, getTvShowInfo, updateActivities } from "../services/tv/tv-service";
import { BrowserWindow } from "electron";
import { spawn } from "node:child_process";
import crypto from "node:crypto";
import langs from "langs";
import { getConfig } from "../services/config-service";
import { getFreePort } from "../utils/common";
import { trackVLC } from "../services/metadata-service";
import { ipcWebContentsSend } from "../utils/electron";
import { Activity } from "../database/schema/activity";
import { getActivities, getLastActivity, saveActivity, updateActivity } from "../database/services/activity-db-service";
import { saveTvShowUnlisted } from "../database/services/tv-show-unlisted-db-service";
import { updateReview } from "../database/services/review-db-service";
import { GroupData, LocalEpisode, SourceLocalData } from "../types/episodes";
import { TvShowFolder } from "../types/tv";
import { hasBackup } from "./sources";
import { Movie } from "../database/schema";

const MERGE_TIME = 3600 * 12;

export async function selectLocalThumbnail(mediaId: number, type: string, sourcePath: string, episodeId?: number): Promise<ResultResponse> {
    const handler = mediaHandlers[type as keyof typeof mediaHandlers];

    const media = handler.find((item) => eq(item.id, mediaId));
    if (!media) return { success: false, message: "Media not found." };

    const episode = episodeId ? getEpisode(and(eq(Episode.id, episodeId), eq(Episode.mediaId, mediaId))) : null;
    if (episodeId && !episode) return { success: false, message: "Episode not found." };

    const sourceFilePath = path.resolve(sourcePath);
    const extension = path.extname(sourceFilePath).toLowerCase();

    if (!IMAGE_EXTENSIONS.includes(extension)) return { success: false, message: "Unsupported image file format." };

    const directory = path.join(cacheRoot(), "images", type);
    const filename = `${mediaId}-${episodeId ? `episode-${episodeId}-` : ""}thumbnail-${path.basename(sourceFilePath)}`;
    const destination = path.join(directory, filename);
    try { await copyFile(sourceFilePath, destination); }
    catch (error) { return { success: false, message: `Failed to save local thumbnail: ${error instanceof Error ? error.message : "Unknown error"}` }; }

    const thumbnail = pathToCacheURL(destination);

    try {
        if (episodeId) updateEpisode(episodeId, { thumbnail });
        else handler.update(mediaId, { thumbnail });
    } catch (error) {
        return { success: false, message: `Failed to update media with new thumbnail: ${error instanceof Error ? error.message : "Unknown error"}` };
    }

    return { success: true, message: "Local thumbnail selected successfully." };
}

export async function saveThumbnail(mediaId: number, type: string, seconds: number, episodeId?: number): Promise<ResultResponse> {
    const handler = mediaHandlers[type as keyof typeof mediaHandlers];

    const media = handler.find((m) => eq(m.id, mediaId)) as MediaListed;

    if (!media || !media.folder || !media.root) return { success: false, message: "Media not found" };

    const filename = episodeId
        ? getEpisode(and(
            eq(Episode.id, episodeId),
            eq(Episode.mediaId, mediaId)
        ))?.filename
        : (media as Movie).videoFile;

    if (!filename) return { success: false, message: "No video file found for this media" };

    const filePath = path.join(media.root, media.folder, filename);

    const frame = await saveFrame(filePath, type, seconds);

    try {
        if (episodeId) updateEpisode(episodeId, { thumbnail: frame });
        else handler.update(mediaId, { thumbnail: frame });
    } catch (e) {
        return { success: false, message: "Failed to save thumbnail" };
    }

    return { success: true, message: "Thumbnail saved successfully" };
}

export async function changeEpisodeFile(episodeId: number, sourcePath: string): Promise<ResultResponse> {
    const episode = getEpisode(and(eq(Episode.id, episodeId)));

    if (!episode) return { success: false, message: "Episode not found" };

    const handler = mediaHandlers[episode.type as keyof typeof mediaHandlers];

    const media = handler.find((m) => eq(m.id, episode.mediaId)) as MediaListed;

    if (!media || !media.folder || !media.root) return { success: false, message: "Media not found" };

    const root = path.resolve(media.root, media.folder);
    const fileDir = path.dirname(path.resolve(sourcePath));

    if (fileDir !== root) return { success: false, message: "File must be directly in the media folder" };

    const extension = path.extname(sourcePath).toLowerCase();

    if (!VIDEO_EXTENSIONS.includes(extension)) return { success: false, message: "Unsupported video file format" };

    const metadata = await getVideoMetadata(root, path.basename(sourcePath));

    try {
        updateEpisode(episodeId, {
            filename: sourcePath.split(path.sep).pop(),
            resolution: JSON.stringify(metadata.resolution),
            videoCodec: metadata.videoCodec,
            audioCodecs: JSON.stringify(metadata.audioCodecs),
            audioLanguages: JSON.stringify(metadata.audioLanguages),
            subtitleLanguages: JSON.stringify(metadata.subtitleLanguages),
            ohash: metadata.ohash,
            lastPlaytime: null,
        });
    } catch (e) {
        return { success: false, message: "Failed to update episode file" };
    }

    return { success: true, message: "Episode file changed successfully" };
}

export async function deleteEpisodeFile(episodeId: number): Promise<ResultResponse> {
    const episode = getEpisode(and(eq(Episode.id, episodeId)));

    if (!episode) return { success: false, message: "Episode not found" };

    const handler = mediaHandlers[episode.type as keyof typeof mediaHandlers];

    const media = handler.find((m) => eq(m.id, episode.mediaId)) as MediaListed;

    if (!media || !media.folder || !media.root) return { success: false, message: "Media not found" };

    try {
        updateEpisode(episodeId, {
            filename: null,
            resolution: "{}",
            videoCodec: null,
            audioCodecs: "[]",
            audioLanguages: "[]",
            subtitleLanguages: "[]",
            ohash: null,
            lastPlaytime: null,
        });
    } catch (e) {
        return { success: false, message: "Failed to delete episode file" };
    }

    return { success: true, message: "Episode file deleted successfully" };
}

export async function deleteEpisode(episodeId: number): Promise<ResultResponse> {
    const episode = getEpisode(and(eq(Episode.id, episodeId)));

    if (!episode) return { success: false, message: "Episode not found" };

    const group = episode.groupId ? getEpisodeGroup(eq(EpisodeGroup.id, episode.groupId)) : null;
    if (!group) return { success: false, message: "Episodes without a group cannot be deleted" };

    if (group.mediaApiId) {
        deleteEpisodes(eq(Episode.groupId, group.id));
        deleteEpisodeGroup(group.id);
    } else {
        deleteEpisodeDB(episodeId);
        const remainingEpisodes = getEpisodes(eq(Episode.groupId, group.id));
        if (remainingEpisodes.length === 0) deleteEpisodeGroup(group.id);
    }

    return { success: true, message: "Episode removed successfully" };
}

export async function removeTvShowEntry(tvShowId: number): Promise<ResultResponse> {
    const tvShow = getTvShow(eq(TvShow.id, tvShowId));

    if (!tvShow) return { success: false, message: "TV show not found" };

    const activities = getActivities(and(
        eq(Activity.mediaId, tvShow.id),
        eq(Activity.mediaApiId, (tvShow.tmdbId || tvShow.id))
    ));

    if (activities.length > 0) {
        const tvShowUnlisted = saveTvShowUnlisted({
            tmdbId: tvShow.tmdbId,
            title: tvShow.title,
            poster: tvShow.poster,
        });

        if (!tvShowUnlisted) return { success: false, message: "Failed to save unlisted TV show entry" };

        for (const activity of activities) {
            updateActivity(activity.id, {
                mediaId: tvShowUnlisted.id,
                mediaApiId: tvShowUnlisted.tmdbId || tvShowUnlisted.id,
            });
            if (activity.reviewId) {
                updateReview(activity.reviewId, { mediaId: tvShowUnlisted.id });
            }
        }
    }

    try {
        deleteEpisodes(and(
            eq(Episode.type, "tv"),
            eq(Episode.mediaId, tvShow.id)
        ));
        deleteTvShow(tvShow.id);
    } catch (error) {
        return { success: false, message: `Failed to remove TV show entry: ${(error as Error).message}` };
    }

    return { success: true, message: "TV show entry removed successfully" };
}

export async function changeTvShow(tvShowId: number, tmdbId: number): Promise<ResultResponse> {
    const tvShow = getTvShow(eq(TvShow.id, tvShowId));

    if (!tvShow) return { success: false, message: "TV show not found" };

    const tvShowInfo = await getTvShowInfo(undefined, tmdbId);

    if (!tvShowInfo) return { success: false, message: `Failed to retrieve TV show info for ID ${tmdbId}` };

    const tvShowData = await formatTvShowInfo(tvShowInfo);

    const updatedTvShow = updateTvShow(tvShowId, { ...tvShowData, metadataRead: 0 });

    if (!updatedTvShow) return { success: false, message: "Failed to update TV show" };

    deleteEpisodes(eq(Episode.mediaId, tvShowId));

    await addTvShowEpisodes(updatedTvShow);

    if (updatedTvShow.tmdbId) await updateActivities(updatedTvShow);

    return { success: true, message: "TV show updated successfully" };
}

export async function addTvShowFolder(tvShowId: number, folderPath: string): Promise<ResultResponse> {
    const folder = path.basename(folderPath);
    const root = path.dirname(folderPath);

    const existingTvShow = getTvShow(and(
        eq(TvShow.folder, folder),
        eq(TvShow.root, root)
    ))
    if (existingTvShow) return { success: false, message: "This folder is already associated with another TV show." };

    const formattedFolder = formatTvShowFolder(folder, root);

    if (!formattedFolder) return { success: false, message: "Invalid TV show folder" };

    const tvShow = getTvShow(eq(TvShow.id, tvShowId));

    if (!tvShow) return { success: false, message: "TV show not found" };

    updateTvShow(tvShowId, {
        folder: formattedFolder.name,
        root: formattedFolder.root,
    })

    return updateTvShowFiles(tvShowId);
}


export async function changeTvShowImage(tvShowId: number, imagePath: string, type: string): Promise<ResultResponse> {
    if (type !== "poster" && type !== "backdrop") return { success: false, message: "Invalid movie image type" };

    const tvShow = getTvShow(eq(TvShow.id, tvShowId));

    if (!tvShow) return { success: false, message: "TV show not found" };

    const image = await getImage(`https://image.tmdb.org/t/p/original${imagePath}`, "tv-shows");

    updateTvShow(tvShowId, { [type]: image, [`${type}Filename`]: imagePath });

    return { success: true, message: `TV show ${type} updated successfully` };
}

export async function selectLocalTvShowImage(tvShowId: number, sourcePath: string, type: string): Promise<ResultResponse> {
    if (type !== "poster" && type !== "backdrop") return { success: false, message: "Invalid movie image type" };

    const movie = getTvShow(eq(TvShow.id, tvShowId));

    if (!movie) return { success: false, message: "Movie not found" }

    const sourceFilePath = path.resolve(sourcePath);
    const extension = path.extname(sourceFilePath).toLowerCase();

    if (!IMAGE_EXTENSIONS.includes(extension)) return { success: false, message: "Unsupported image file format" };


    const directory = path.join(cacheRoot(), "images", "tv-shows");
    const filename = `${tvShowId}-${type}-${path.basename(sourceFilePath)}`;
    const destination = path.join(directory, filename);

    try { await copyFile(sourceFilePath, destination); }
    catch (error) { return { success: false, message: `Failed to copy image file: ${error instanceof Error ? error.message : "Unknown error"}` }; }

    const image = pathToCacheURL(destination);

    try {
        updateTvShow(tvShowId, { [type]: image, [`${type}Filename`]: filename });
        return { success: true, message: `TV show ${type} updated successfully` };
    } catch (error) {
        return { success: false, message: `Failed to update TV show ${type}: ${error instanceof Error ? error.message : "Unknown error"}` };
    }
}

export async function resetTvShowProgress(tvShowId: number, season: number, episode: number): Promise<ResultResponse> {
    const tvShow = getTvShow(eq(TvShow.id, tvShowId));

    if (!tvShow) return { success: false, message: "TV show not found" };

    const group = getEpisodeGroup(eq(EpisodeGroup.number, season));
    if (!group) return { success: false, message: "Season not found" };

    const seasons = getEpisodeGroups(and(
        eq(EpisodeGroup.mediaId, tvShow.id),
        eq(EpisodeGroup.type, "tv")
    ));

    seasons.forEach(s => {
        if (s.number === group.number) {
            console.log(`Resetting season ${s.number} progress to episode ${episode - 1}`);
            updateEpisodeGroup(s.id, {
                status: 'watching',
                episodesWatched: episode - 1
            });
        } else if ((s.number ?? 0) < (group.number ?? 0)) {
            console.log(`Resetting season ${s.number} progress to completed`);
            updateEpisodeGroup(s.id, {
                status: 'completed',
                episodesWatched: s.episodes ?? 0
            });
        } else {
            console.log(`Resetting season ${s.number} progress to 0`);
            updateEpisodeGroup(s.id, {
                status: 'watching',
                episodesWatched: 0
            });
        }
    });

    const updatedSeasons = getEpisodeGroups(and(
        eq(EpisodeGroup.mediaId, tvShow.id),
        eq(EpisodeGroup.type, "tv")
    ));

    const totalWatched = updatedSeasons
        .filter(s => (s.number ?? 0) <= (group.number ?? 0))
        .reduce((sum, group) => sum + group.episodesWatched, 0);

    console.log(`Total episodes watched after reset: ${totalWatched}`);

    updateTvShow(tvShow.id, {
        status: "watching",
        episodesWatched: totalWatched,
    });

    return { success: true, message: "Progress reset successfully" };
}

export async function addTvShowManually(tmdbId: number, folderPath?: string): Promise<ResultResponse> {
    if (folderPath) {
        const folder = path.basename(folderPath);
        const root = path.dirname(folderPath);

        const existingTvShow = getTvShow(and(
            eq(TvShow.folder, folder),
            eq(TvShow.root, root)
        ));
        if (existingTvShow) return { success: false, message: "This folder is already associated with another TV show." };
    }

    try { await addTvShow(folderPath, tmdbId); }
    catch (error) { return { success: false, message: `Failed to add TV show: ${(error as Error).message}` }; }

    return { success: true, message: "TV show added successfully" };
}

function computeProgress(season: EpisodeGroup, episodeNumber: number) {
    const total = season.episodes ?? Infinity;
    const finished = episodeNumber >= total;
    const repeated = season.repeated ?? 0;

    return {
        status: finished ? "completed" : (season.status || "watching"),
        progress: episodeNumber,
        repeat: finished && season.status === "rewatching" ? repeated + 1 : repeated,
    };
}

export async function markTvShowEpisodeWatched(episodeId: number, tracking: boolean): Promise<ResultResponse> {
    const episode = getEpisode(eq(Episode.id, episodeId));

    if (!episode || !episode.number) return { success: false, message: "Episode not found." };

    const tvShow = getTvShow(eq(TvShow.id, episode.mediaId));

    if (!tvShow || !tvShow.seasons) return { success: false, message: "TV show not found." };

    const season = getEpisodeGroup(eq(EpisodeGroup.id, episode.groupId!));

    if (!season || !season.number) return { success: false, message: "Season not found." };

    const base = tracking && season.status === "completed"
        ? { ...season, status: "rewatching", episodesWatched: 0 }
        : season;

    const now = new Date().toISOString();
    updateEpisode(episode.id, { lastPlaytime: 0, lastWatched: now });

    const next = tracking ? computeProgress(base, episode.number) : null;

    if (next) {
        updateEpisodeGroup(season.id, {
            status: next.status,
            episodesWatched: next.progress,
            repeated: next.repeat,
        });

        updateTvShow(tvShow.id, { lastWatched: now });

        if (season.number <= tvShow.seasons) {
            const seasons = getEpisodeGroups(and(
                eq(EpisodeGroup.mediaId, tvShow.id),
                eq(EpisodeGroup.type, "tv"),
                lte(EpisodeGroup.number, season.number!)
            ));

            const totalWatched = seasons.reduce((sum, group) => sum + group.episodesWatched, 0);

            updateTvShow(tvShow.id, {
                status: next.status,
                episodesWatched: totalWatched,
                repeated: next.repeat
            });
        }
    } else {
        updateTvShow(tvShow.id, { lastWatched: now });
    }

    const episodeWatched = {
        id: episode.id,
        title: episode.title,
        number: episode.number,
        season: season.number,
    }

    const activityTitle = (tvShow.title || tvShow.folder) as string;

    const lastActivity = next ? getLastActivity(and(
        eq(Activity.kind, "episodes-watched"),
        eq(Activity.category, "tv")
    )) : null;

    if (lastActivity && lastActivity.mediaId === tvShow.id && lastActivity.title === activityTitle) {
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
        mediaId: tvShow.id,
        kind: "episodes-watched",
        category: "tv",
        title: activityTitle,
        timestamp: now,
        episodes: JSON.stringify([episodeWatched]),
    });

    return { success: true, message: "Episode progress saved." };
}

export async function playTvShowEpisode(parent: BrowserWindow, episodeId: number, subtitle: string, audio: string, continuePlaying: boolean): Promise<ResultResponse> {
    const VLC_PATH = getConfig().VLCPath;

    if (!VLC_PATH) return { success: false, message: "VLC path is not set in the configuration." };

    const episode = getEpisode(eq(Episode.id, episodeId));

    if (!episode) return { success: false, message: "Episode not found." };

    const tvShow = getTvShow(eq(TvShow.id, episode.mediaId));

    if (!tvShow) return { success: false, message: "TV show not found." };

    if (!tvShow.root || !tvShow.folder || !episode.filename) return { success: false, message: "Episode video file or TV show folder is not set." };

    const root = path.resolve(tvShow.root);
    const filePath = path.resolve(root, tvShow.folder, episode.filename);

    if (!filePath.startsWith(root + path.sep)) return { success: false, message: "Invalid episode file path." };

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
        const subtitleFilePath = tvShow.subtitleFolder
            ? path.resolve(tvShow.root, tvShow.folder, tvShow.subtitleFolder, subtitle)
            : path.resolve(tvShow.root, tvShow.folder, subtitle);

        if (!subtitleFilePath.startsWith(root + path.sep)) return { success: false, message: "Invalid subtitle file path" };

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
            ipcWebContentsSend("tvShowEpisodeClosed", parent.webContents, result);
        });
        return { success: true };
    } catch (error) {
        return { success: false, message: `Failed to play TV show episode: ${error instanceof Error ? error.message : "Unknown error"}` };
    }
}

export async function updateTvShowFiles(tvShowId: number): Promise<ResultResponse> {
    const tvShow = getTvShow(eq(TvShow.id, tvShowId));
    const episodes = getEpisodes(and(
        eq(Episode.type, "tv"),
        eq(Episode.mediaId, tvShowId)
    ));

    if (!tvShow) return { success: false, message: "TV show not found" };

    try {
        if (!tvShow.folder || !tvShow.root) return { success: false, message: "TV show folder or root is not set" };
        await stat(path.join(tvShow.root, tvShow.folder));
    } catch (error) {
        const sources = JSON.parse(tvShow.sources || "[]") as DownloadSource[];
        sources.filter(async (source) => source.type === 'link' || (source.type === "torrent" && !(await hasBackup(source.source))));
        updateTvShow(tvShowId, {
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
        return { success: false, message: error instanceof Error ? error.message : "TV show folder not found" };
    }

    deleteEpisodes(and(
        eq(Episode.type, "tv"),
        eq(Episode.mediaId, tvShowId)
    ));
    updateTvShow(tvShowId, { metadataRead: 0 });

    await addTvShowEpisodes(tvShow);

    return { success: true, message: "TV show data updated successfully" };
}

async function formatLocalEpisodeFiles(tvShow: TvShow, episodes: LocalEpisode[]): Promise<NewEpisode[]> {
    let folder: TvShowFolder | undefined;

    if (tvShow.folder && tvShow.root) folder = formatTvShowFolder(tvShow.folder, tvShow.root);

    if (!folder) throw new Error("Invalid TV show folder: it must exist and contain video files.");

    const newEpisodes = await Promise.all(episodes.map(async (episode) => {
        let metadata: VideoMetadata | undefined;

        try { metadata = await getVideoMetadata(folder.path, episode.file) }
        catch (error) { console.error(`Failed to read metadata for episode "${episode.file}" of movie "${tvShow.title || tvShow.folder}":`, error); }

        return {
            mediaId: tvShow.id,
            type: "tv",
            filename: episode.file,
            title: episode.title,
            number: episode.number,
            duration: metadata?.duration ? metadata.duration / 60 : undefined,
            filesize: metadata?.filesize,
            resolution: JSON.stringify(metadata?.resolution || {}),
            videoCodec: metadata?.videoCodec,
            audioCodecs: JSON.stringify(metadata?.audioCodecs || []),
            audioLanguages: JSON.stringify(metadata?.audioLanguages || []),
            subtitleLanguages: JSON.stringify(metadata?.subtitleLanguages || []),
            ohash: metadata?.ohash,
        }
    }));

    return newEpisodes;
}

export async function createTvShowEpisodeGroup(tvShowId: number, data: string): Promise<ResultResponse> {
    const tvShow = getTvShow(eq(TvShow.id, tvShowId));

    if (!tvShow) return { success: false, message: "TV show not found" };

    const source = JSON.parse(data);

    const groupData = source as GroupData;
    let group: EpisodeGroup | undefined;

    try {
        group = saveEpisodeGroup({
            mediaId: tvShow.id,
            type: "tv",
            title: groupData.title,
        });
    } catch (error) {
        return { success: false, message: `Failed to create episode section: ${error instanceof Error ? error.message : "Unknown error"}` };
    }

    const localData = source as SourceLocalData;
    const newEpisodes = await formatLocalEpisodeFiles(tvShow, localData.episodes);

    newEpisodes.map((ep) => { ep.groupId = group.id; })

    try {
        saveEpisodes(newEpisodes);
    } catch (error) {
        return { success: false, message: `Failed to save new episodes: ${error instanceof Error ? error.message : "Unknown error"}` };
    }

    return { success: true, message: "Movie episode source updated successfully" };
}
import { and, eq, lte } from "drizzle-orm";
import { getVideoMetadata, saveFrame } from "../services/metadata-service";
import { MediaListed, ResultResponse } from "../types/common";
import { mediaHandlers } from "../utils/handlers";
import { deleteEpisode as deleteEpisodeDB, deleteEpisodes, getEpisode, getEpisodes, updateEpisode } from "../database/services/episode-db-service";
import { Episode } from "../database/schema/episodes";
import path from "node:path";
import { copyFile, mkdir } from "node:fs/promises";
import { cacheRoot } from "../services/cache-service";
import { getImage, pathToCacheURL } from "../utils/common";
import { IMAGE_EXTENSIONS, VIDEO_EXTENSIONS } from "../utils/constants";
import { deleteEpisodeGroup, getEpisodeGroup, getEpisodeGroups, saveEpisodeGroup, updateEpisodeGroup } from "../database/services/episode-group-db-service";
import { EpisodeGroup } from "../database/schema/episode-groups";
import { TvShow } from "../database/schema/tv-show";
import { deleteTvShow, getTvShow, updateTvShow } from "../database/services/tv-show-db-service";
import { addTvShow, formatTvShowFolder } from "../services/tv/tv-service";
import { updateEpisodeGroup as updateEpisodeGroupDB } from "../database/services/episode-group-db-service";
import { BrowserWindow } from "electron";
import { spawn } from "node:child_process";
import crypto from "node:crypto";
import langs from "langs";
import { getConfig } from "../services/config-service";
import { getFreePort } from "../utils/common";
import { trackVLC } from "../services/metadata-service";
import { ipcWebContentsSend } from "../utils/electron";
import { getTvShowEpisodeGroup } from "../services/tv/tv-service";
import { buildEpisodeFileIndex, findEpisodeFile } from "../services/tv/episode-service";
import { TMDBEpisode } from "../types/tmdb";
import { saveEpisodes } from "../database/services/episode-db-service";
import { Activity } from "../database/schema/activity";
import { getActivities, getLastActivity, saveActivity, updateActivity } from "../database/services/activity-db-service";
import { saveTvShowUnlisted } from "../database/services/tv-show-unlisted-db-service";
import { updateReview } from "../database/services/review-db-service";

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

    const media: MediaListed | null = handler.find((m) => eq(m.id, mediaId));

    if (!media || !media.folder) return { success: false, message: "Media not found" };

    const filename = episodeId
        ? getEpisode(and(
            eq(Episode.id, episodeId),
            eq(Episode.mediaId, mediaId)
        ))?.filename
        : media.videoFile;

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

    const media: MediaListed | null = handler.find((m) => eq(m.id, episode.mediaId));

    if (!media || !media.folder) return { success: false, message: "Media not found" };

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
    }
    catch (e) {
        return { success: false, message: "Failed to update episode file" };
    }

    return { success: true, message: "Episode file changed successfully" };
}

export async function deleteEpisodeFile(episodeId: number): Promise<ResultResponse> {
    const episode = getEpisode(and(eq(Episode.id, episodeId)));

    if (!episode) return { success: false, message: "Episode not found" };

    const handler = mediaHandlers[episode.type as keyof typeof mediaHandlers];

    const media: MediaListed | null = handler.find((m) => eq(m.id, episode.mediaId));

    if (!media || !media.folder) return { success: false, message: "Media not found" };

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
    }
    catch (e) {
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

    updateEpisodeGroup(group.id, {
        status: 'watching',
        episodesWatched: episode - 1
    });

    const seasons = getEpisodeGroups(and(
        eq(EpisodeGroup.mediaId, tvShow.id),
        eq(EpisodeGroup.type, "tv"),
        lte(EpisodeGroup.number, group.number!)
    ));

    const totalWatched = seasons.reduce((sum, group) => sum + group.episodesWatched, 0);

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
import { and, eq } from "drizzle-orm";
import { getVideoMetadata, saveFrame } from "../services/metadata-service";
import { MediaListed, ResultResponse } from "../types/common";
import { mediaHandlers } from "../utils/handlers";
import { deleteEpisode as deleteEpisodeDB, deleteEpisodes, getEpisode, getEpisodes, updateEpisode } from "../database/services/episode-db-service";
import { Episode } from "../database/schema/episodes";
import path from "node:path";
import { copyFile } from "node:fs/promises";
import { cacheRoot } from "../services/cache-service";
import { pathToCacheURL } from "../utils/common";
import { IMAGE_EXTENSIONS, VIDEO_EXTENSIONS } from "../utils/constants";
import { deleteEpisodeGroup, getEpisodeGroup } from "../database/services/episode-group-db-service";
import { EpisodeGroup } from "../database/schema/episode-groups";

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
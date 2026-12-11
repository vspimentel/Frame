import { and, eq } from "drizzle-orm";
import { saveFrame } from "../services/metadata-service";
import { MediaListed, ResultResponse } from "../types/common";
import { mediaHandlers } from "../utils/handlers";
import { getEpisode, updateEpisode } from "../database/services/episode-db-service";
import { Episode } from "../database/schema/episodes";
import path from "node:path";
import { copyFile } from "node:fs/promises";
import { cacheRoot } from "../services/cache-service";
import { ensureDirectory, pathToCacheURL } from "../utils/common";
import { IMAGE_EXTENSIONS } from "../utils/constants";

export async function selectLocalThumbnail(mediaId: number, type: string, sourcePath: string, episodeId?: number): Promise<ResultResponse> {
    const handler = mediaHandlers[type as keyof typeof mediaHandlers];
    if (!handler) return { success: false, message: "Unsupported media type." };
    if (!episodeId && type !== "movie") return { success: false, message: "Local thumbnails are only supported for movies and episodes." };

    const media = handler.find((item) => eq(item.id, mediaId));
    if (!media) return { success: false, message: "Media not found." };
    if (episodeId && !getEpisode(and(eq(Episode.id, episodeId), eq(Episode.mediaId, mediaId)))) {
        return { success: false, message: "Episode not found." };
    }

    const source = path.resolve(sourcePath);
    const extension = path.extname(source).toLowerCase();
    if (!IMAGE_EXTENSIONS.includes(extension)) return { success: false, message: "Unsupported image file format." };

    const directory = path.join(cacheRoot(), "images", type);
    const filename = `${mediaId}-${episodeId ? `episode-${episodeId}-` : ""}thumbnail-${path.basename(source)}`;
    const destination = path.join(directory, filename);
    try {
        await ensureDirectory(directory);
        await copyFile(source, destination);
        const thumbnail = pathToCacheURL(destination);
        if (episodeId) updateEpisode(episodeId, { thumbnail });
        else mediaHandlers.movie.update(mediaId, { thumbnail });
        return { success: true, message: "Local thumbnail selected successfully." };
    } catch (error) {
        return { success: false, message: `Failed to save local thumbnail: ${error instanceof Error ? error.message : "Unknown error"}` };
    }
}

export async function saveThumbnail(mediaId: number, type: string, seconds: number, episodeId?: number): Promise<ResultResponse> {
    const handler = mediaHandlers[type as keyof typeof mediaHandlers];

    const media: MediaListed | null = handler.find((m) => eq(m.id, mediaId));

    if (!media || !media.folder) {
        return { success: false, message: "Media not found" };
    }

    const filename = episodeId
        ? getEpisode(and(
            eq(Episode.id, episodeId),
            eq(Episode.mediaId, mediaId)
        ))?.filename
        : media.videoFile;

    const filePath = path.join(media.root, media.folder, filename);

    const frame = await saveFrame(filePath, type, seconds);

    try {
        if (episodeId) {
            updateEpisode(episodeId, { thumbnail: frame });
        } else {
            handler.update(mediaId, { thumbnail: frame });
        }
    } catch (e) {
        return { success: false, message: "Failed to save thumbnail" };
    }

    return { success: true, message: "Thumbnail saved successfully" };
}

import path from "node:path";
import { updateMovie } from "../database/services/movie-db-service";
import { copyFile } from "node:fs/promises";
import { updateMovieFiles } from "./movie";
import { DownloadSource, MediaListed, ResultResponse } from "../types/common";
import { eq } from "drizzle-orm";
import { mediaHandlers } from "../utils/handlers";
import fs from "node:fs/promises";
import { updateAnimeFiles } from "./anime";
import { updateAnime } from "../database/services/anime-db-service";
import { updateTvShowFiles } from "./tv";
import { updateTvShow } from "../database/services/tv-show-db-service";
import { cacheRoot } from "../services/cache-service";
import { ensureDirectory } from "../utils/common";
export async function addTorrentFile(mediaId: number, type: string, sourcePath: string): Promise<ResultResponse> {
    const handler = mediaHandlers[type as keyof typeof mediaHandlers];

    const sourceFilePath = path.resolve(sourcePath);
    const extension = path.extname(sourceFilePath).toLowerCase();

    if (extension !== ".torrent") return { success: false, message: "Not a torrent file" };

    const media = handler.find((m) => eq(m.id, mediaId)) as MediaListed | undefined;

    if (!media) return { success: false, message: "Media not found" };

    if (!media.root || !media.folder) {
        const appPath = path.join(cacheRoot(), "files", "torrents");
        const destinationPath = path.join(appPath, path.basename(sourceFilePath));

        try { await copyFile(sourceFilePath, destinationPath) }
        catch (error) { return { success: false, message: `Failed to add torrent file: ${error instanceof Error ? error.message : "Unknown error"}` }; }
    } else {
        const folderPath = path.resolve(media.root, media.folder);
        const destinationPath = path.join(folderPath, path.basename(sourceFilePath));

        try { await copyFile(sourceFilePath, destinationPath) }
        catch (error) { return { success: false, message: `Failed to add torrent file: ${error instanceof Error ? error.message : "Unknown error"}` }; }

        if (type === "movie") return await updateMovieFiles(mediaId);
        else if (type === "anime") return await updateAnimeFiles(mediaId);
        else if (type === "tv") return await updateTvShowFiles(mediaId);
        else return { success: false, message: "Invalid media type" };
    }

    return { success: true, message: "Torrent file added successfully" };
}

export async function addDownloadLink(mediaId: number, type: string, link: string): Promise<ResultResponse> {
    const handler = mediaHandlers[type as keyof typeof mediaHandlers];

    const media = handler.find((m) => eq(m.id, mediaId)) as MediaListed | undefined;
    if (!media) return { success: false, message: "Media not found" };

    const sources = JSON.parse(media.sources || "[]") as DownloadSource[];

    if (!/^https?:\/\/.+/.test(link)) return { success: false, message: "Invalid link format" };

    if (sources.some(source => source.type === "link" && source.source === link)) return { success: false, message: "Link already exists" };

    sources.push({ type: "link", source: link });

    if (type === "movie") updateMovie(mediaId, { sources: JSON.stringify(sources) });
    else if (type === "anime") updateAnime(mediaId, { sources: JSON.stringify(sources) });
    else if (type === "tv") updateTvShow(mediaId, { sources: JSON.stringify(sources) });
    else return { success: false, message: "Invalid media type" };

    return { success: true, message: "Link added successfully" };
}


export async function deleteSource(mediaId: number, type: string, sourceType: string, sourceValue: string): Promise<ResultResponse> {
    const handler = mediaHandlers[type as keyof typeof mediaHandlers];

    const media = handler.find((m) => eq(m.id, mediaId)) as MediaListed | undefined;
    if (!media) return { success: false, message: "Media not found" };

    const sources = JSON.parse(media.sources || "[]") as DownloadSource[];

    const updatedSources = sources.filter(source => !(source.type === sourceType && source.source === sourceValue));

    if (updatedSources.length === sources.length) return { success: false, message: "Source not found" };

    if (type === "movie") updateMovie(mediaId, { sources: JSON.stringify(updatedSources) });
    else if (type === "anime") updateAnime(mediaId, { sources: JSON.stringify(updatedSources) });
    else if (type === "tv") updateTvShow(mediaId, { sources: JSON.stringify(updatedSources) });
    else return { success: false, message: "Invalid media type" };

    return { success: true, message: "Source deleted successfully" };
}

export async function backupSources(mediaId: number, type: string): Promise<ResultResponse> {
    const handler = mediaHandlers[type as keyof typeof mediaHandlers];

    const media = handler.find((m) => eq(m.id, mediaId)) as MediaListed | undefined;
    if (!media) return { success: false, message: "Media not found" };

    if (!media.root || !media.folder) return { success: false, message: "Media folder information is missing" };

    const sources = JSON.parse(media.sources || "[]") as DownloadSource[];

    const folderPath = path.resolve(media.root, media.folder);
    const appPath = path.join(cacheRoot(), "files", "torrents");

    for (const source of sources) {
        if (source.type === "link") continue;

        const sourceFilePath = path.join(folderPath, source.source);
        const destinationPath = path.join(appPath, source.source);

        ensureDirectory(appPath);

        try { await copyFile(sourceFilePath, destinationPath) }
        catch (error) { return { success: false, message: `Failed to backup source file: ${error instanceof Error ? error.message : "Unknown error"}` }; }
    }

    return { success: true, message: "Sources backed up successfully" };
}

export async function hasBackup(torrent: string): Promise<boolean> {
    const appPath = path.join(cacheRoot(), "files", "torrents");
    const backupPath = path.join(appPath, torrent);

    try { await fs.access(backupPath); return true; }
    catch { return false; }
}
import path from "node:path";
import { getConfig } from "../services/config-service";
import { MediaListed, ResultResponse } from "../types/common";
import { SubtitleDownloadResult } from "../types/open-subtitles";
import { spawn } from "node:child_process";
import { copyFile } from "node:fs/promises";
import { updateMovieFiles } from "./movie";
import { eq } from "drizzle-orm";
import fs from "node:fs";
import { SUBTITLE_EXTENSIONS } from "../utils/constants";
import { mediaHandlers } from "../utils/handlers";
import { updateAnimeFiles } from "./anime";
import { updateTvShowFiles } from "./tv";
import { getSubtitleFile } from "../services/open-subtitles-service";
import { getEpisode, updateEpisode } from "../database/services/episode-db-service";
import { Episode, EpisodeGroup, Movie } from "../database/schema";
import { getMovie, updateMovie } from "../database/services/movie-db-service";
import { ohash } from "../services/metadata-service";
import { getEpisodeGroup } from "../database/services/episode-group-db-service";

const config = getConfig();

const VLC_PATH = config.VLCPath;

export async function addSubtitleFile(mediaId: number, type: string, sourcePath: string): Promise<ResultResponse> {
    const handler = mediaHandlers[type as keyof typeof mediaHandlers];

    const media = handler.find((m) => eq(m.id, mediaId)) as MediaListed | undefined;

    if (!media) return { success: false, message: "Media not found" };

    if (!media.root || !media.folder) return { success: false, message: "Media folder information is missing" };

    const mediaFolderPath = path.resolve(media.root, media.folder);

    const sourceFilePath = path.resolve(sourcePath);
    const extension = path.extname(sourceFilePath).toLowerCase();

    if (!SUBTITLE_EXTENSIONS.includes(extension)) return { success: false, message: "Unsupported subtitle file format" };

    let destinationPath: string | undefined;

    if (type === "movie") {
        destinationPath = path.resolve(mediaFolderPath, path.basename(sourceFilePath));
    } else if (type === "anime") {
        if (media.format === "MOVIE") {
            destinationPath = path.resolve(mediaFolderPath, path.basename(sourceFilePath));
        } else {
            const subtitleFolder = media.subtitleFolder || "Subs";
            destinationPath = path.resolve(mediaFolderPath, subtitleFolder, path.basename(sourceFilePath));
        }
    } else if (type === "tv") {
        const subtitleFolder = media.subtitleFolder || "Subs";
        destinationPath = path.resolve(mediaFolderPath, subtitleFolder, path.basename(sourceFilePath));
    }

    if (!destinationPath) return { success: false, message: "Failed to determine destination path for subtitle file" };

    try {
        fs.mkdirSync(path.dirname(destinationPath), { recursive: true });
        await copyFile(sourceFilePath, destinationPath);
    } catch (error) {
        console.error(`Failed to add subtitle file for media ID ${mediaId} of type ${type}:`, error);
        return { success: false, message: `Failed to add subtitle file: ${error instanceof Error ? error.message : "Unknown error"}` };
    }

    if (type === "movie") return updateMovieFiles(mediaId);
    else if (type === "anime") return updateAnimeFiles(mediaId);
    else if (type === "tv") return updateTvShowFiles(mediaId);
    else return { success: false, message: "Unsupported media type" };
}

export async function testSubtitle(mediaId: number, type: string, subtitleFileId: number): Promise<ResultResponse> {
    let result: SubtitleDownloadResult;

    try { result = await getSubtitleFile(subtitleFileId); }
    catch (error) { return { success: false, message: `Failed to obtain the subtitle file: ${error}` }; }

    if (!result.filename) return { success: false, message: `Limit will reset in ${result.reset}.` };

    const media = type === "movie" ? getMovie(eq(Movie.id, mediaId)) : getEpisode(eq(Episode.id, mediaId));

    if (!media) return { success: false, message: `Media with ID ${mediaId} not found` };

    let root: string;
    let file: string;

    if (type === "movie") {
        const movie = media as Movie;

        if (!movie.root || !movie.folder || !movie.videoFile) return { success: false, message: "Movie folder or video file information is missing." };

        root = path.resolve(movie.root);
        file = path.resolve(root, movie.folder, movie.videoFile);
    } else if (type === "episode") {
        const episode = media as Episode;

        if (!episode.filename) return { success: false, message: "Episode video file information is missing." };

        const handler = mediaHandlers[episode.type as keyof typeof mediaHandlers];
        const parentMedia = handler.find((m) => eq(m.id, episode.mediaId)) as MediaListed | undefined;

        if (!parentMedia || !parentMedia.root || !parentMedia.folder) return { success: false, message: "Parent media folder information is missing." };

        root = path.resolve(parentMedia.root);
        file = path.resolve(root, parentMedia.folder, episode.filename);
    } else {
        return { success: false, message: "Unsupported media type" };
    }

    if (!root || !file) return { success: false, message: "Media root or file path is missing." };

    if (!file.startsWith(root + path.sep)) return { success: false, message: "Invalid file path" };

    const args: string[] = [file];

    args.push("--no-sub-autodetect-file");
    args.push(`--sub-file=${result.filename}`);

    try {
        const vlc = spawn(VLC_PATH, args, {
            detached: true,
            stdio: "ignore",
        });

        vlc.on("error", (err) => {
            console.error("Failed to start VLC:", err);
        });

        vlc.unref();
        return { success: true };
    } catch (error) {
        return { success: false, message: `Failed to play movie: ${(error as Error).message}` };
    }
}

export async function saveSubtitleFile(mediaId: number, type: string, subtitleFileId: number, subtitleFileName: string): Promise<ResultResponse> {
    let result: SubtitleDownloadResult;

    try { result = await getSubtitleFile(subtitleFileId) }
    catch (error) { return { success: false, message: `Failed to obtain the subtitle file: ${error}` }; }

    if (!result.filename) return { success: false, message: `Limit will reset in ${result.reset}.` };

    const media = type === "movie" ? getMovie(eq(Movie.id, mediaId)) : getEpisode(eq(Episode.id, mediaId));

    if (!media) return { success: false, message: `Media with ID ${mediaId} not found` };

    let filePath: string;

    if (type === "movie") {
        const movie = media as Movie;

        if (!movie.root || !movie.folder || !movie.videoFile) return { success: false, message: "Movie folder or video file information is missing." };

        const folder = movie.folder;
        const root = path.resolve(movie.root);
        const filename = `${subtitleFileName}.srt`;

        filePath = path.resolve(root, folder, filename);
    } else if (type === "episode") {
        const episode = media as Episode;

        if (!episode.filename) return { success: false, message: "Episode video file information is missing." };

        const handler = mediaHandlers[episode.type as keyof typeof mediaHandlers];
        const parentMedia = handler.find((m) => eq(m.id, episode.mediaId)) as MediaListed | undefined;

        if (!parentMedia || !parentMedia.root || !parentMedia.folder) return { success: false, message: "Parent media folder information is missing." };

        const root = path.resolve(parentMedia.root);
        const folder = parentMedia.folder;
        const subtitleFolder = parentMedia.subtitleFolder || "Subs";

        const season = episode.groupId ? getEpisodeGroup(eq(EpisodeGroup.id, episode.groupId))?.number : 0;

        const filename = episode.type === "anime"
            ? `${episode.number}.srt`
            : episode.type === "tv"
                ? `S${season}${episode.number}.srt`
                : `${subtitleFileName}.srt`;

        filePath = path.resolve(root, folder, subtitleFolder, filename);
    } else {
        return { success: false, message: "Unsupported media type" };
    }

    if (!filePath) return { success: false, message: "Media root path is missing." };

    try {
        fs.mkdirSync(path.dirname(filePath), { recursive: true });
        await copyFile(result.filename, filePath);
    }
    catch (error) {
        return { success: false, message: `Failed to add subtitle file: ${error instanceof Error ? error.message : "Unknown error"}` };
    }

    if (type === "movie") return updateMovieFiles(mediaId);
    else if (type === "episode") {
        const episode = media as Episode;
        if (episode.type === "anime") return updateAnimeFiles(episode.mediaId);
        else if (episode.type === "tv") return updateTvShowFiles(episode.mediaId);
        else return { success: false, message: "Unsupported episode type" };
    }
    else return { success: false, message: "Unsupported media type" };
}



export async function calculateHash(mediaId: number, type: string): Promise<ResultResponse> {
    const media = type === "movie" ? getMovie(eq(Movie.id, mediaId)) : getEpisode(eq(Episode.id, mediaId));

    if (!media) return { success: false, message: `Media with ID ${mediaId} not found` };

    let root: string;
    let file: string;

    if (type === "movie") {
        const movie = media as Movie;

        if (!movie.root || !movie.folder || !movie.videoFile) return { success: false, message: "Movie folder or video file information is missing." };

        root = path.resolve(movie.root);
        file = path.resolve(root, movie.folder, movie.videoFile);
    } else if (type === "episode") {
        const episode = media as Episode;

        if (!episode.filename) return { success: false, message: "Episode video file information is missing." };

        const handler = mediaHandlers[episode.type as keyof typeof mediaHandlers];
        const parentMedia = handler.find((m) => eq(m.id, episode.mediaId)) as MediaListed | undefined;

        if (!parentMedia || !parentMedia.root || !parentMedia.folder) return { success: false, message: "Parent media folder information is missing." };

        root = path.resolve(parentMedia.root);
        file = path.resolve(root, parentMedia.folder, episode.filename);
    } else {
        return { success: false, message: "Unsupported media type" };
    }

    if (!root || !file) return { success: false, message: "Media root or file path is missing." };

    let ohashValue: string;

    try { ohashValue = ohash(file); }
    catch (error) { throw new Error(`Failed to compute ohash for file "${file}": ${error}`); }

    if (type === "movie") {
        updateMovie(mediaId, { ohash: ohashValue });
    } else if (type === "episode") {
        updateEpisode(mediaId, { ohash: ohashValue });
    }

    return { success: true };
}
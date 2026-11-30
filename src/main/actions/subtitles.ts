import path from "node:path";
import { getConfig } from "../services/config-service";
import { getSubtitleFile } from "../services/movies/open-subtitles-service";
import { ResultResponse } from "../types/common";
import { SubtitleDownloadResult } from "../types/open-subtitles";
import { spawn } from "node:child_process";
import { copyFile } from "node:fs/promises";
import { updateMovieFiles } from "./movie";
import { getMovie } from "../database/services/movie-db-service";
import { Movie } from "../database/schema/movie";
import { eq } from "drizzle-orm";
import { SUBTITLE_EXTENSIONS } from "../utils/constants";

const config = getConfig();

const VLC_PATH = config.VLCPath;

export async function addSubtitleFile(movieId: number, sourcePath: string): Promise<ResultResponse> {
    const movie = getMovie(eq(Movie.id, movieId));

    if (!movie) {
        return { success: false, message: "Movie not found" };
    }

    if (!movie.root || !movie.folder) {
        return { success: false, message: "Movie folder information is missing" };
    }

    const movieFolderPath = path.resolve(movie.root, movie.folder);

    const sourceFilePath = path.resolve(sourcePath);
    const extension = path.extname(sourceFilePath).toLowerCase();

    if (!SUBTITLE_EXTENSIONS.includes(extension)) return { success: false, message: "Unsupported subtitle file format" };

    const destinationPath = path.join(movieFolderPath, path.basename(sourceFilePath));

    try {
        await copyFile(sourceFilePath, destinationPath);
    } catch (error) {
        return { success: false, message: `Failed to add subtitle file: ${error instanceof Error ? error.message : "Unknown error"}` };
    }

    return updateMovieFiles(movieId);
}

export async function testSubtitle(movieId: number, subtitleFileId: number): Promise<ResultResponse> {
    let result: SubtitleDownloadResult;

    try {
        result = await getSubtitleFile(subtitleFileId);
    } catch (error) {
        return { success: false, message: `Failed to obtain the subtitle file: ${error}` };
    }

    if (!result.filename) {
        return { success: false, message: `Limit will reset in ${result.reset}.` };
    }

    const movie = getMovie(eq(Movie.id, movieId));

    if (!movie) {
        return { success: false, message: "Movie not found." }
    }

    if (!movie.root || !movie.folder || !movie.videoFile) {
        return { success: false, message: "Movie folder or video file information is missing." };
    }

    const root = path.resolve(movie.root);
    const videoFilePath = path.resolve(root, movie.folder, movie.videoFile);
    ;

    if (!videoFilePath.startsWith(root + path.sep)) {
        return { success: false, message: "Invalid file path" };
    }

    const args: string[] = [videoFilePath];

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

export async function saveSubtitleFile(movieId: number, subtitleFileId: number, subtitleFileName: string): Promise<ResultResponse> {
    let result: SubtitleDownloadResult;

    try {
        result = await getSubtitleFile(subtitleFileId);
    } catch (error) {
        return { success: false, message: `Failed to obtain the subtitle file: ${error}` };
    }

    if (!result.filename) {
        return { success: false, message: `Limit will reset in ${result.reset}.` };
    }

    const movie = getMovie(eq(Movie.id, movieId));

    if (!movie) {
        return { success: false, message: "Movie not found." }
    }

    if (!movie.root || !movie.folder) {
        return { success: false, message: "Movie folder information is missing." };
    }

    const root = path.resolve(movie.root);
    const subtitleFilePath = path.resolve(root, movie.folder, `${subtitleFileName}.srt`);

    if (!subtitleFilePath.startsWith(root + path.sep)) {
        return { success: false, message: "Invalid subtitle file path" };
    }

    try {
        await copyFile(result.filename, subtitleFilePath);
    } catch (error) {
        return { success: false, message: `Failed to add subtitle file: ${error instanceof Error ? error.message : "Unknown error"}` };
    }

    return updateMovieFiles(movieId);
}

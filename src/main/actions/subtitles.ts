import path from "node:path";
import { getConfig } from "../services/config-service";
import { getSubtitleFile } from "../services/movies/open-subtitles-service";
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
        const subtitleFolder = (media as import("../database/schema/tv-show").TvShow).subtitleFolder || "Subs";
        destinationPath = path.resolve(mediaFolderPath, subtitleFolder, path.basename(sourceFilePath));
        handler.update(mediaId, { subtitleFolder } as never);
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
    else if (type === "tv") return { success: true, message: "Subtitle file added successfully." };
    else return { success: false, message: "Unsupported media type" };
}

export async function testSubtitle(mediaId: number, type: string, subtitleFileId: number): Promise<ResultResponse> {
    let result: SubtitleDownloadResult;

    try { result = await getSubtitleFile(subtitleFileId); }
    catch (error) { return { success: false, message: `Failed to obtain the subtitle file: ${error}` }; }

    if (!result.filename) return { success: false, message: `Limit will reset in ${result.reset}.` };

    const handlers = mediaHandlers[type as keyof typeof mediaHandlers];
    const media = handlers.find((m) => eq(m.id, mediaId)) as MediaListed | undefined;

    if (!media) return { success: false, message: "Media not found." }

    if (!media.root || !media.folder || !media.videoFile) return { success: false, message: "Media folder or video file information is missing." };

    const root = path.resolve(media.root);
    const videoFilePath = path.resolve(root, media.folder, media.videoFile);

    if (!videoFilePath.startsWith(root + path.sep)) return { success: false, message: "Invalid file path" };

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

export async function saveSubtitleFile(mediaId: number, type: string, subtitleFileId: number, subtitleFileName: string): Promise<ResultResponse> {
    let result: SubtitleDownloadResult;

    try { result = await getSubtitleFile(subtitleFileId) }
    catch (error) { return { success: false, message: `Failed to obtain the subtitle file: ${error}` }; }

    if (!result.filename) return { success: false, message: `Limit will reset in ${result.reset}.` };

    const handlers = mediaHandlers[type as keyof typeof mediaHandlers];
    const media = handlers.find((m) => eq(m.id, mediaId)) as MediaListed | undefined;

    if (!media) return { success: false, message: "Media not found." }

    if (!media.root || !media.folder) return { success: false, message: "Media folder information is missing." };

    const root = path.resolve(media.root);
    const subtitleFilePath = path.resolve(root, media.folder, `${subtitleFileName}.srt`);

    if (!subtitleFilePath.startsWith(root + path.sep)) return { success: false, message: "Invalid subtitle file path" };

    try { await copyFile(result.filename, subtitleFilePath); }
    catch (error) { return { success: false, message: `Failed to add subtitle file: ${error instanceof Error ? error.message : "Unknown error"}` }; }

    if (type === "movie") return updateMovieFiles(mediaId);
    else if (type === "anime") return updateAnimeFiles(mediaId);
    else return { success: false, message: "Unsupported media type" };
}

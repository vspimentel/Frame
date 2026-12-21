import { ChildProcess, execFile } from "node:child_process";
import { promisify } from "node:util";
import fs from "node:fs/promises";
import fsSync from "node:fs";
import ffprobeStatic from "ffprobe-static";
import ffmpegStatic from "ffmpeg-static";
import { ProbeData } from "../types/ffmpeg";
import path from "node:path";
import { franc } from "franc";
import langs from "langs";
import { getConfig } from "./config-service";
import { MediaListed, PlaybackResult, VideoMetadata } from "../types/common";
import { ensureDirectory, hash, pathToCacheURL, unpackedPath } from "../utils/common";
import { cacheRoot } from "./cache-service";
import { mediaHandlers } from "../utils/handlers";
import { and, eq } from "drizzle-orm";
import { Episode } from "../database/schema/episodes";
import { getEpisode } from "../database/services/episode-db-service";
import { Movie } from "../database/schema";

const config = getConfig();

const preferredSubtitleLanguages = config.moviePreferences.subtitleLanguage || ["eng"];
const execFileAsync = promisify(execFile);
const CHUNK_SIZE = 65536;

export async function getVideoMetadata(folder: string, videoFile: string): Promise<VideoMetadata> {
    const filePath = path.join(folder, videoFile);

    const ffprobePath = unpackedPath(ffprobeStatic.path);

    if (!ffprobePath) throw new Error("FFProbe binary not found");

    const [{ stdout }, file] = await Promise.all([
        execFileAsync(ffprobePath, [
            "-v", "error",
            "-show_format",
            "-show_streams",
            "-of", "json",
            filePath
        ], {
            encoding: "utf-8",
            maxBuffer: 10 * 1024 * 1024
        }),
        fs.stat(filePath)
    ]);

    const probe = JSON.parse(stdout) as ProbeData;
    const streams = probe.streams || [];
    const video = streams.find(stream => stream.codec_type === "video");
    const audio = streams.filter(stream => stream.codec_type === "audio");
    const subtitles = streams.filter(stream => stream.codec_type === "subtitle");

    if (!video || !audio) throw new Error("Video or audio stream not found");

    const videoResolution = getResolutionTag(video.height);
    const duration = video.duration ? parseFloat(video.duration) : undefined;
    const videoCodec = video.codec_name ? video.codec_name.trim().toUpperCase() : undefined;
    const audioCodecs = [...new Set(
        audio.flatMap(stream =>
            stream.codec_name ? [stream.codec_name.trim().toUpperCase()] : []
        )
    )];
    const audioLanguages = [...new Set(
        audio.flatMap(stream =>
            stream.tags?.language ? [
                langs.where("2B", stream.tags.language.trim())?.["1"] ||
                langs.where("3", stream.tags.language.trim())?.["1"] ||
                stream.tags.language.trim()
            ] : []
        )
    )];
    const subtitleLanguages = [...new Set(
        subtitles.flatMap(stream =>
            stream.tags?.language ? [
                langs.where("2B", stream.tags.language.trim())?.["1"] ||
                langs.where("3", stream.tags.language.trim())?.["1"] ||
                stream.tags.language.trim()
            ] : []
        )
    )];

    let ohashValue: string = "";

    if (subtitleLanguages.length === 0 || !preferredSubtitleLanguages.some(lang => subtitleLanguages.includes(lang))) {
        try { ohashValue = ohash(filePath); }
        catch (error) { throw new Error(`Failed to compute ohash for file "${filePath}": ${error}`); }
    }

    return {
        filesize: file.size,
        resolution: {
            tag: videoResolution,
            width: video.width,
            height: video.height
        },
        duration: duration,
        videoCodec: videoCodec,
        audioCodecs: audioCodecs,
        audioLanguages: audioLanguages,
        subtitleLanguages: subtitleLanguages,
        ohash: ohashValue
    }
}

export function getSubtitleLanguage(folder: string, subtitleFile: string): string {
    const ext = path.extname(subtitleFile).toLowerCase();
    const content = fsSync.readFileSync(path.join(folder, subtitleFile), "utf-8");
    let text = "";

    if (ext === ".srt" || ext === ".vtt" || ext === ".sub" || ext === ".idx" || ext === ".txt") {
        text = content
            .replace(/^\uFEFF/, "")
            .split(/\r?\n/)
            .filter((line: string) => !/^\s*\d+\s*$/.test(line))
            .filter((line: string) => !/^\s*\d{2}:\d{2}:\d{2}[,.]\d{3}\s*-->/.test(line))
            .filter((line: string) => !/^\s*WEBVTT\s*$/.test(line))
            .join(" ")
            .replace(/<[^>]*>/g, " ")
            .replace(/\s+/g, " ")
            .trim();
    }

    if (ext === ".ass" || ext === ".ssa") {
        text = content
            .split(/\r?\n/)
            .filter((line: string) => line.startsWith("Dialogue:"))
            .map((line: string) => line.slice("Dialogue:".length).split(",").slice(9).join(","))
            .join(" ")
            .replace(/\{[^}]*\}/g, " ")
            .replace(/\\N|\\n|\\h/g, " ")
            .replace(/\s+/g, " ")
            .trim();
    }

    text = text.slice(0, 20000);

    if (text.length < 100) return "und"
    const guess = franc(text, { minLength: 100 })
    return langs.where("3", guess)?.["1"] || "und";
}

function getResolutionTag(height: number): string {
    if (height >= 4100) return "8K";
    if (height >= 2050) return "4K";
    if (height >= 1370) return "2K";
    if (height >= 1020) return "1080p";
    if (height >= 680) return "720p";
    if (height >= 450) return "480p";

    return "SD";
}

export function ohash(filepath: string): string {
    const fd = fsSync.openSync(filepath, 'r');
    const { size: filesize } = fsSync.fstatSync(fd);

    if (filesize < CHUNK_SIZE * 2) {
        fsSync.closeSync(fd);
        throw new Error(`File too small: ${filesize} bytes`);
    }

    let hash = BigInt(filesize);
    const buf = Buffer.alloc(8);

    for (let i = 0; i < CHUNK_SIZE / 8; i++) {
        fsSync.readSync(fd, buf, 0, 8, i * 8);
        hash = (hash + buf.readBigUInt64LE(0)) & 0xFFFFFFFFFFFFFFFFn;
    }

    const tailOffset = Math.max(0, filesize - CHUNK_SIZE);
    for (let i = 0; i < CHUNK_SIZE / 8; i++) {
        fsSync.readSync(fd, buf, 0, 8, tailOffset + i * 8);
        hash = (hash + buf.readBigUInt64LE(0)) & 0xFFFFFFFFFFFFFFFFn;
    }

    fsSync.closeSync(fd);
    return hash.toString(16).padStart(16, '0');
}


export function trackVLC(child: ChildProcess, port: number, password: string, start: number, onProgress: (time: number, length: number) => void): Promise<PlaybackResult> {
    let lastTime = start;
    let length = 0;
    let closed = false;
    let timer: NodeJS.Timeout | undefined;
    const auth = "Basic " + Buffer.from(`:${password}`).toString("base64");

    const poll = async () => {
        if (closed) return;
        try {
            const response = await fetch(`http://127.0.0.1:${port}/requests/status.json`, {
                headers: { Authorization: auth },
                signal: AbortSignal.timeout(1500),
            });
            if (!response.ok) throw new Error(String(response.status));
            const status = await response.json();
            if (closed) return;
            if (status.length) length = status.length;
            if (status.time !== undefined) {
                lastTime = status.time;
                onProgress(lastTime, length);
            }
        } catch (error) {
            if (!closed) console.warn("Failed to fetch VLC status:", (error as Error).message);
        }
        finally {
            if (!closed) timer = setTimeout(poll, 1000);
        }
    };

    timer = setTimeout(poll, 1000);

    return new Promise((resolve) => {
        const done = () => {
            if (closed) return;
            closed = true;
            clearTimeout(timer);
            const finished = (length - lastTime) <= Math.max(300, length * 0.06);
            resolve({ lastTime, length, finished });
        };
        child.once("exit", done);
        child.once("error", done);
    });
}

let current: AbortController | null = null;

export async function getFramePreview(mediaId: number, type: string, seconds: number, episodeId?: number): Promise<string | null> {
    current?.abort();

    const handler = mediaHandlers[type as keyof typeof mediaHandlers];

    const media = handler.find((m) => eq(m.id, mediaId)) as MediaListed;

    if (!media) throw new Error(`Media with ID ${mediaId} not found`);

    if (!media.folder || !media.root) return null;

    const filename = episodeId
        ? getEpisode(and(
            eq(Episode.id, episodeId),
            eq(Episode.mediaId, mediaId)
        ))?.filename
        : (media as Movie).videoFile;

    if (!filename) throw new Error(`No video file found for media ID ${mediaId}${episodeId ? ` and episode ID ${episodeId}` : ""}`);

    const filePath = path.join(media.root, media.folder, filename);

    if (!ffmpegStatic) throw new Error("ffmpeg binary not found");
    const ffmpegPath = unpackedPath(ffmpegStatic);

    const controller = (current = new AbortController());

    try {
        const { stdout } = await execFileAsync(ffmpegPath, [
            "-v", "error",
            "-ss", seconds.toFixed(2),
            "-i", filePath,
            "-frames:v", "1",
            "-vf", "scale=640:-2",
            "-q:v", "4",
            "-f", "image2pipe", "-vcodec", "mjpeg", "pipe:1",
        ], { encoding: "buffer", maxBuffer: 20 * 1024 * 1024, signal: controller.signal });

        return `data:image/jpeg;base64,${stdout.toString("base64")}`;
    } catch (error) {
        if (controller.signal.aborted) return null;
        throw error;
    }
}

export async function saveFrame(filePath: string, type: string, seconds: number): Promise<string> {
    if (!ffmpegStatic) throw new Error("ffmpeg binary not found");
    const ffmpegPath = unpackedPath(ffmpegStatic);

    const dir = path.join(cacheRoot(), "images", type);
    await ensureDirectory(dir);
    const dest = path.join(dir, `${hash(filePath)}.jpg`);

    await execFileAsync(ffmpegPath, [
        "-v", "error", "-y",
        "-ss", seconds.toFixed(2),
        "-i", filePath,
        "-frames:v", "1",
        "-vf", "scale=1280:-2",
        "-q:v", "2",
        dest,
    ]);

    return pathToCacheURL(dest);
}

export function parseCompressedFileVol(filePath: string) {
    const name = path.basename(filePath);
    const directory = path.dirname(filePath);

    const partRar = /^(.+)\.part(\d+)\.rar$/i.exec(name);

    if (partRar) {
        return {
            name: `${partRar[1]}.rar`,
            path: path.join(directory, name),
            extension: "rar",
            index: Number(partRar[2]),
        };
    }

    const split = /^(.+\.(?:7z|zip))\.(\d{3,})$/i.exec(name);

    if (split) {
        return {
            path: path.join(directory, split[1]),
            extension: split[1].split(".").pop() || "",
            index: Number(split[2]),
        };
    }

    const oldRar = /^(.+)\.r(\d{2})$/i.exec(name);

    if (oldRar) {
        return {
            path: path.join(directory, `${oldRar[1]}.rar`),
            extension: "rar",
            index: Number(oldRar[2]) + 2,
        };
    }

    const splitZip = /^(.+)\.z(\d{2})$/i.exec(name);

    if (splitZip) {
        return {
            path: path.join(directory, `${splitZip[1]}.zip`),
            extension: "zip",
            index: Number(splitZip[2]),
        };
    }

    return null;
}
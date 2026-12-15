import path from "node:path";
import { deleteMovie, getMovie, updateMovie } from "../database/services/movie-db-service";
import { getVideoMetadata, ohash, trackVLC } from "../services/metadata-service";
import { addMovie, chooseLanguage, formatMovieFolder, formatMovieInfo, getMovieInfo, getMovieMetadata } from "../services/movies/movies-service";
import { ResultResponse, SubtitleFile, VideoMetadata } from "../types/common";
import crypto from "node:crypto";
import { getConfig } from "../services/config-service";
import { spawn } from "node:child_process";
import langs from "langs";
import { and, eq } from "drizzle-orm";
import { Movie } from "../database/schema/movie";
import { getFreePort, getImage, pathToCacheURL } from "../utils/common";
import { BrowserWindow } from "electron";
import { ipcWebContentsSend } from "../utils/electron";
import { copyFile, stat } from "node:fs/promises";
import { getActivities, updateActivity } from "../database/services/activity-db-service";
import { saveMovieUnlisted } from "../database/services/movie-unlisted-db-service";
import { Activity } from "../database/schema/activity";
import { updateReview } from "../database/services/review-db-service";
import { IMAGE_EXTENSIONS, VIDEO_EXTENSIONS } from "../utils/constants";
import { cacheRoot } from "../services/cache-service";
import { GroupData, LocalEpisode, SourceLocalData } from "../types/episodes";
import { EpisodeGroup } from "../database/schema/episode-groups";
import { saveEpisodeGroup } from "../database/services/episode-group-db-service";
import { Episode, NewEpisode } from "../database/schema/episodes";
import { MovieFolder } from "../types/movies";
import { getEpisode, saveEpisodes, updateEpisode } from "../database/services/episode-db-service";

export async function addMovieFolder(movieId: number, folderPath: string): Promise<ResultResponse> {
    const folder = path.basename(folderPath);
    const root = path.dirname(folderPath);

    const existingMovie = getMovie(and(
        eq(Movie.folder, folder),
        eq(Movie.root, root)
    ));
    if (existingMovie) return { success: false, message: "This folder is already associated with another movie." };

    const formattedFolder = formatMovieFolder(folder, root);

    if (!formattedFolder) return { success: false, message: "Invalid movie folder" };

    const movie = getMovie(eq(Movie.id, movieId));

    if (!movie) return { success: false, message: "Movie not found" };

    updateMovie(movieId, {
        folder: formattedFolder.name,
        root: formattedFolder.root,
    })

    return updateMovieFiles(movieId);
}

export async function updateMovieFiles(movieId: number): Promise<ResultResponse> {
    const movie = getMovie(eq(Movie.id, movieId));

    if (!movie) return { success: false, message: "Movie not found" };

    try {
        if (!movie.folder || !movie.root) return { success: false, message: "Movie folder or root is not set" };
        await stat(path.join(movie.root, movie.folder));
    } catch (error) {
        const sources = JSON.parse(movie.sources || "[]");
        sources.filter((source: any) => source.type !== "torrent")
        updateMovie(movieId, {
            folder: null,
            root: null,
            filesize: null,
            videoFile: null,
            subtitleFiles: JSON.stringify([]),
            sources: JSON.stringify(sources),
            resolution: JSON.stringify({ tag: "", width: 0, height: 0 }),
            videoCodec: null,
            audioCodecs: JSON.stringify([]),
            audioLanguages: JSON.stringify([]),
            subtitleLanguages: JSON.stringify([]),
            selectedAudioLanguage: null,
            selectedSubtitleLanguage: null,
        });
        return { success: false, message: error instanceof Error ? error.message : "Movie folder not found" };
    }

    const folder = formatMovieFolder(movie.folder, movie.root);

    if (!folder) return { success: false, message: "Invalid movie folder" };

    const metadata = await getMovieMetadata(folder, movie.originalLanguage || undefined);

    try { updateMovie(movieId, metadata); }
    catch (error) { return { success: false, message: `Failed to update movie files: ${error instanceof Error ? error.message : "Unknown error"}` }; }

    return { success: true, message: "Movie data updated successfully" };
}

export async function playMovie(parent: BrowserWindow, movieId: number, subtitle: string, audio: string, continuePlaying: boolean): Promise<ResultResponse> {
    const VLC_PATH = getConfig().VLCPath;

    if (!VLC_PATH) return { success: false, message: "VLC path is not set in the configuration." };

    const movie = getMovie(eq(Movie.id, movieId));

    if (!movie) return { success: false, message: "Movie not found." };

    if (!movie.videoFile || !movie.folder || !movie.root) return { success: false, message: "Movie file or folder is not set." };

    const root = path.resolve(movie.root);
    const filePath = path.resolve(root, movie.folder, movie.videoFile);

    if (!filePath.startsWith(root + path.sep)) return { success: false, message: "Invalid file path" };

    const startTime = continuePlaying ? movie.lastPlaytime || 0 : 0;
    const port = await getFreePort();
    const password = crypto.randomUUID();

    const args = [
        filePath,
        "--no-one-instance",
        "--play-and-exit",
        "--extraintf=http",
        `--http-host=localhost`,
        `--http-port=${port}`,
        `--http-password=${password}`,
        `--start-time=${startTime}`
    ];

    if (audio !== "und" && audio !== "") {
        const audioCode = langs.where("1", audio)?.["2B"] || audio;
        args.push(`--audio-language=${audioCode}`);
    }

    args.push("--no-sub-autodetect-file");

    if (subtitle.includes('.')) {
        const subtitleFilePath = path.resolve(movie.root, movie.folder, subtitle);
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

        vlc.once("error", (err) => console.error("Failed to start VLC:", err));

        let lastSave = 0;
        trackVLC(vlc, port, password, startTime, (time, length) => {
            if (Date.now() - lastSave > 1000 && length > 0) {
                lastSave = Date.now();
                updateMovie(movieId, { lastPlaytime: time });
            }
        }).then((result) => {
            updateMovie(movieId, { lastPlaytime: result.finished ? 0 : result.lastTime });
            ipcWebContentsSend("movieClosed", parent.webContents, result);
        })

        return { success: true };
    } catch (error) {
        return { success: false, message: `Failed to play movie: ${(error as Error).message}` };
    }
}

export async function changeMovie(movieId: number, tmbdId: number): Promise<ResultResponse> {
    const movie = getMovie(eq(Movie.id, movieId));

    if (!movie) return { success: false, message: "Movie not found" };

    const movieInfo = await getMovieInfo(undefined, tmbdId);

    if (!movieInfo) return { success: false, message: `Failed to retrieve movie info for ID ${tmbdId}` };

    const movieData = await formatMovieInfo(movieInfo);

    const updatedMovie = updateMovie(movieId, movieData);

    if (!updatedMovie) return { success: false, message: "Failed to update movie" };

    return { success: true, message: "Movie updated successfully" };
}

export async function changeMovieImage(movieId: number, imagePath: string, type: string): Promise<ResultResponse> {
    if (type !== "poster" && type !== "backdrop") return { success: false, message: "Invalid movie image type" };

    const movie = getMovie(eq(Movie.id, movieId));

    if (!movie) return { success: false, message: "Movie not found" };

    const image = await getImage(`https://image.tmdb.org/t/p/original${imagePath}`, "movies");

    updateMovie(movieId, { [type]: image, [`${type}Filename`]: imagePath });

    return { success: true, message: `Movie ${type} updated successfully` };
}

export async function selectLocalMovieImage(movieId: number, sourcePath: string, type: string): Promise<ResultResponse> {
    if (type !== "poster" && type !== "backdrop") return { success: false, message: "Invalid movie image type" };

    const movie = getMovie(eq(Movie.id, movieId));

    if (!movie) return { success: false, message: "Movie not found" }

    const sourceFilePath = path.resolve(sourcePath);
    const extension = path.extname(sourceFilePath).toLowerCase();

    if (!IMAGE_EXTENSIONS.includes(extension)) return { success: false, message: "Unsupported image file format" };

    const directory = path.join(cacheRoot(), "images", "movies");
    const filename = `${movieId}-${type}-${path.basename(sourceFilePath)}`;
    const destination = path.join(directory, filename);

    try { await copyFile(sourceFilePath, destination); }
    catch (error) { return { success: false, message: `Failed to copy image file: ${error instanceof Error ? error.message : "Unknown error"}` }; }

    const image = pathToCacheURL(destination);

    try {
        updateMovie(movieId, { [type]: image, [`${type}Filename`]: filename });
        return { success: true, message: `Movie ${type} updated successfully` };
    } catch (error) {
        return { success: false, message: `Failed to update movie ${type}: ${error instanceof Error ? error.message : "Unknown error"}` };
    }
}

export async function calculateMovieHash(movieId: number): Promise<ResultResponse> {
    const movie = getMovie(eq(Movie.id, movieId));

    if (!movie) return { success: false, message: `Movie with ID ${movieId} not found` };

    if (!movie.folder || !movie.root || !movie.videoFile) return { success: false, message: "Movie folder, root, or video file is not set" };

    const root = path.resolve(movie.root);
    const file = path.resolve(root, movie.folder, movie.videoFile);

    let ohashValue: string;

    try { ohashValue = ohash(file); }
    catch (error) { throw new Error(`Failed to compute ohash for file "${file}": ${error}`); }

    updateMovie(movieId, { ohash: ohashValue });

    return { success: true };
}

export async function addMovieManually(tmdbId: number, folderPath?: string): Promise<ResultResponse> {
    if (folderPath) {
        const folder = path.basename(folderPath);
        const root = path.dirname(folderPath);

        const existingMovie = getMovie(and(
            eq(Movie.folder, folder),
            eq(Movie.root, root)
        ));
        if (existingMovie) return { success: false, message: "This folder is already associated with another movie." };
    }

    try { await addMovie(folderPath, tmdbId); }
    catch (error) { return { success: false, message: `Failed to add movie: ${(error as Error).message}` }; }

    return { success: true, message: "Movie added successfully" };
}

export async function removeMovieEntry(movieId: number): Promise<ResultResponse> {
    const movie = getMovie(eq(Movie.id, movieId));

    if (!movie) return { success: false, message: "Movie not found" };

    const activities = getActivities(and(
        eq(Activity.mediaId, movie.id),
        eq(Activity.mediaApiId, (movie.tmbdId || movie.id))
    ));

    if (activities.length > 0) {
        const movieUnlisted = saveMovieUnlisted({
            tmbdId: movie.tmbdId,
            title: movie.title,
            poster: movie.poster,
        });

        if (!movieUnlisted) {
            return { success: false, message: "Failed to save unlisted movie entry" };
        }

        for (const activity of activities) {
            updateActivity(activity.id, {
                mediaId: movieUnlisted.id,
                mediaApiId: movieUnlisted.tmbdId || movieUnlisted.id,
            });
            if (activity.reviewId) {
                updateReview(activity.reviewId, { mediaId: movieUnlisted.id });
            }
        }
    }

    try {
        deleteMovie(movieId);
    } catch (error) {
        return { success: false, message: `Failed to remove movie entry: ${(error as Error).message}` };
    }

    return { success: true, message: "Movie entry removed successfully" };
}



export async function playMovieExtra(parent: Electron.BrowserWindow, extraId: number): Promise<ResultResponse> {
    const VLC_PATH = getConfig().VLCPath;

    if (!VLC_PATH) return { success: false, message: "VLC path is not set in the configuration." };

    const episode = getEpisode(eq(Episode.id, extraId));

    if (!episode) return { success: false, message: "Episode not found." };

    const movie = getMovie(eq(Movie.id, episode.mediaId));

    if (!movie) return { success: false, message: "Movie episode not found." };

    if (!movie.root || !movie.folder || !episode.filename) return { success: false, message: "Episode video file or movie folder is not set." };

    const root = path.resolve(movie.root);
    const filePath = path.resolve(root, movie.folder, episode.filename);

    if (!filePath.startsWith(root + path.sep)) return { success: false, message: "Invalid episode file path." };

    const port = await getFreePort();
    const password = crypto.randomUUID();
    const startTime = episode.lastPlaytime || 0;

    const args = [
        filePath,
        "--no-one-instance",
        "--play-and-exit",
        "--extraintf=http",
        "--http-host=localhost",
        `--http-port=${port}`,
        `--http-password=${password}`,
        `--start-time=${startTime}`
    ];

    try {
        const vlc = spawn(VLC_PATH, args, { stdio: "ignore" });

        vlc.once("error", (error) => console.error("Failed to start VLC:", error));

        let lastSave = 0;
        trackVLC(vlc, port, password, 0, (time, length) => {
            if (Date.now() - lastSave > 1000 && length > 0) {
                lastSave = Date.now();
                updateEpisode(episode.id, { lastPlaytime: time });
            }
        }).then((result) => {
            updateEpisode(episode.id, { lastPlaytime: result.finished ? 0 : result.lastTime });
            ipcWebContentsSend("movieExtraClosed", parent.webContents, result);
        });
        return { success: true };
    } catch (error) {
        return { success: false, message: `Failed to play movie extra: ${error instanceof Error ? error.message : "Unknown error"}` };
    }
}

export async function changeMovieFile(movieId: number, sourcePath: string): Promise<ResultResponse> {
    const preferredAudioLanguages = getConfig().moviePreferences.audioLanguage || ["eng"];
    const preferredSubtitleLanguages = getConfig().moviePreferences.subtitleLanguage || ["eng"];

    const movie = getMovie(and(eq(Movie.id, movieId)));

    if (!movie || !movie.folder || !movie.root) return { success: false, message: "Movie not found or missing folder path" }

    const root = path.resolve(movie.root, movie.folder);
    const fileDir = path.dirname(path.resolve(sourcePath));

    if (fileDir !== root) return { success: false, message: "File must be directly in the media folder" };

    const extension = path.extname(sourcePath).toLowerCase();

    if (!VIDEO_EXTENSIONS.includes(extension)) return { success: false, message: "Unsupported video file format" };

    const metadata = await getVideoMetadata(root, path.basename(sourcePath));

    const subtitleFiles = JSON.parse(movie.subtitleFiles || "[]") as SubtitleFile[];

    const audioLanguages = metadata?.audioLanguages || [];
    const subtitleLanguages = [...new Set([...subtitleFiles.map((item) => item.language), ...(metadata?.subtitleLanguages || [])])];

    try {
        updateMovie(movieId, {
            videoFile: sourcePath.split(path.sep).pop(),
            filesize: metadata.filesize,
            ohash: metadata.ohash,
            resolution: JSON.stringify(metadata.resolution),
            videoCodec: metadata.videoCodec,
            audioCodecs: JSON.stringify(metadata.audioCodecs),
            audioLanguages: JSON.stringify(metadata.audioLanguages),
            subtitleLanguages: JSON.stringify(metadata.subtitleLanguages),
            selectedAudioLanguage: chooseLanguage(audioLanguages, preferredAudioLanguages, movie.originalLanguage || undefined),
            selectedSubtitleLanguage: chooseLanguage(subtitleLanguages, preferredSubtitleLanguages, movie.originalLanguage || undefined),
        });
    }
    catch (e) {
        return { success: false, message: "Failed to update movie file" };
    }

    return { success: true, message: "Movie file changed successfully" };
}

async function formatLocalEpisodeFiles(movie: Movie, episodes: LocalEpisode[]): Promise<NewEpisode[]> {
    let folder: MovieFolder | undefined;

    if (movie.folder && movie.root) folder = formatMovieFolder(movie.folder, movie.root);

    if (!folder) throw new Error("Invalid movie folder: it must exist and contain video files.");

    const newEpisodes = await Promise.all(episodes.map(async (episode) => {
        let metadata: VideoMetadata | undefined;

        try { metadata = await getVideoMetadata(folder.path, episode.file) }
        catch (error) { console.error(`Failed to read metadata for episode "${episode.file}" of movie "${movie.title || movie.folder}":`, error); }

        return {
            mediaId: movie.id,
            type: "movie",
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


export async function createMovieEpisodeGroup(movieId: number, data: string): Promise<ResultResponse> {
    const movie = getMovie(eq(Movie.id, movieId));

    if (!movie) return { success: false, message: "Movie not found" };

    const source = JSON.parse(data);

    const groupData = source as GroupData;
    let group: EpisodeGroup | undefined;

    try {
        group = saveEpisodeGroup({
            mediaId: movie.id,
            type: "movie",
            title: groupData.title,
        });
    } catch (error) {
        return { success: false, message: `Failed to create episode section: ${error instanceof Error ? error.message : "Unknown error"}` };
    }

    const localData = source as SourceLocalData;
    const newEpisodes = await formatLocalEpisodeFiles(movie, localData.episodes);

    newEpisodes.map((ep) => { ep.groupId = group.id; })

    try {
        saveEpisodes(newEpisodes);
    } catch (error) {
        return { success: false, message: `Failed to save new episodes: ${error instanceof Error ? error.message : "Unknown error"}` };
    }

    return { success: true, message: "Movie episode source updated successfully" };
}
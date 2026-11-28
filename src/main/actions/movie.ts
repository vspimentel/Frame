import path from "node:path";
import { deleteMovie, getMovie, updateMovie } from "../database/services/movie-db-service";
import { getMovieMetadata, getSubtitleLanguage, ohash } from "../services/metadata-service";
import { addMovie, formatMovieFolder } from "../services/movies-service";
import { DownloadSource, ResultResponse, SubtitleFile } from "../types/common";
import { MovieMetadata, PlaybackResult } from "../types/movies";
import crypto from "node:crypto";
import { getConfig } from "../services/config-service";
import { getMovieInfo, getTMDBImage } from "../services/tmdb-service";
import { ChildProcess, spawn } from "node:child_process";
import langs from "langs";
import { and, eq } from "drizzle-orm";
import { Movie } from "../database/schema/movie";
import { ensureDirectory, getFreePort, pathToCacheURL } from "../utils/common";
import { BrowserWindow } from "electron";
import { ipcWebContentsSend } from "../utils/electron";
import { copyFile, stat } from "node:fs/promises";
import { getActivities, updateActivity } from "../database/services/activity-db-service";
import { deleteMovieUnlisted, getMovieUnlisted, saveMovieUnlisted } from "../database/services/movie-unlisted-db-service";
import { Activity } from "../database/schema/activity";
import { MovieUnlisted } from "../database/schema/movies-unlisted";
import { getReview, updateReview } from "../database/services/review-db-service";
import { Review } from "../database/schema/review";
import { IMAGE_EXTENSIONS } from "../utils/constants";
import { cacheRoot } from "../services/cache-service";

const config = getConfig();

const VLC_PATH = config.VLCPath;
const preferredAudioLanguages = config.preferences.audioLanguage || ["eng"];
const preferredSubtitleLanguages = config.preferences.subtitleLanguage || ["eng"];

export async function addFolder(movieId: number, folderPath: string): Promise<ResultResponse> {

    const folder = path.basename(folderPath);
    const root = path.dirname(folderPath);

    if (getMovie(and(eq(Movie.folder, folder), eq(Movie.root, root)))) {
        return { success: false, message: "This folder is already associated with another movie." };
    }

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
        if (!movie.folder || !movie.root) throw new Error("Movie folder or root is not set");
        await stat(path.join(movie.root, movie.folder));
    } catch (error) {
        updateMovie(movieId, {
            folder: null,
            root: null,
            filesize: null,
            videoFile: null,
            subtitleFiles: JSON.stringify([]),
            sources: JSON.stringify([]),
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

    const formattedFolder = formatMovieFolder(movie.folder, movie.root);

    if (!formattedFolder) return { success: false, message: "Invalid movie folder" };

    const folderPath = path.join(formattedFolder?.root, formattedFolder?.name);

    let metadata: MovieMetadata | undefined;

    try {
        metadata = await getMovieMetadata(folderPath, formattedFolder!.videoFile);
    } catch (error) {
        console.error(`Failed to get metadata for movie "${movie.folder}":`, error);
    }

    let subtitleFiles: SubtitleFile[] = [];

    if (formattedFolder.subtitlesFiles.length > 0) {
        subtitleFiles = formattedFolder.subtitlesFiles.map((subtitleFile, index) => {
            try {
                const language = getSubtitleLanguage(folderPath, subtitleFile);
                return {
                    file: subtitleFile,
                    language: `${language}-${index + 1}`,
                };
            } catch (error) {
                console.error(`Failed to read subtitle language for movie "${movie.folder}" and subtitle file "${subtitleFile}":`, error);
                return {
                    file: subtitleFile,
                    language: `und-${index + 1}`,
                };
            }
        });
    }

    const selectPreferredLanguage = (available: string[], preferred: string[]): string => {
        for (let preferredLang of preferred) {
            if (preferredLang === "original") preferredLang = movie.originalLanguage || "";
            for (const availableLang of available) {
                if (availableLang.split("-")[0] === preferredLang) {
                    return availableLang;
                }
            }
        }
        return available[0] || "";
    };

    const availableSubtitleLanguages = [
        ...new Set([
            ...subtitleFiles.map((subtitle) => subtitle.language),
            ...(metadata?.subtitleLanguages || [])
        ])
    ];
    const selectedAudioLanguage = selectPreferredLanguage(metadata?.audioLanguages || [], preferredAudioLanguages);
    const selectedSubtitleLanguage = selectPreferredLanguage(availableSubtitleLanguages || [], preferredSubtitleLanguages);


    let sources: DownloadSource[] = [];

    if (formattedFolder.torrentFiles.length > 0) {
        sources = formattedFolder.torrentFiles.map((torrentFile) => ({
            type: "torrent",
            source: torrentFile,
        }));
    }

    updateMovie(movieId, {
        filesize: metadata?.filesize || null,
        videoFile: formattedFolder.videoFile,
        subtitleFiles: JSON.stringify(subtitleFiles),
        sources: JSON.stringify(sources),
        resolution: JSON.stringify(metadata?.resolution || { tag: "", width: 0, height: 0 }),
        videoCodec: metadata?.videoCodec || "",
        audioCodecs: JSON.stringify(metadata?.audioCodecs || []),
        audioLanguages: JSON.stringify(metadata?.audioLanguages || []),
        subtitleLanguages: JSON.stringify(metadata?.subtitleLanguages || []),
        selectedAudioLanguage: selectedAudioLanguage,
        selectedSubtitleLanguage: selectedSubtitleLanguage,
    });

    return { success: true, message: "Movie data updated successfully" };
}

function trackVLC(child: ChildProcess, port: number, password: string, start: number, onProgress: (time: number, length: number) => void): Promise<PlaybackResult> {
    let lastTime = start;
    let length: number
    const auth = "Basic " + Buffer.from(`:${password}`).toString("base64");

    const poll = setInterval(async () => {
        try {
            const response = await fetch(`http://localhost:${port}/requests/status.json`, {
                headers: { Authorization: auth },
                signal: AbortSignal.timeout(1500)
            });
            if (!response.ok) throw new Error(response.status.toString());
            const status = await response.json();
            if (status.length) length = status.length;
            if (status.time !== undefined) {
                lastTime = status.time;
                onProgress(lastTime, length);
            }
        } catch (error) {
            console.error("Failed to fetch VLC status:", error);
        }
    }, 1000);

    return new Promise((resolve) => {
        const done = () => {
            clearInterval(poll);
            const finished = (length - lastTime) <= Math.max(300, length * 0.06);
            resolve({ lastTime, length, finished });
        }
        child.once("exit", done);
        child.once("error", done);
    })
}

/**
 * Plays a movie file using the default system player.
 * @async
 * @param movieId {number} The ID of the movie to play.
 * @param subtitle {string} The language code of the subtitle to use, or the name of the subtitle file.
 * @param audio {string} The language code of the audio track to use.
 * @param continuePlaying {boolean} Whether to continue playing the movie from where it left off.
 * @returns {Promise<ResultResponse>} A promise that resolves to a ResultResponse indicating success or failure of the operation.
 */
export async function playMovie(parent: BrowserWindow, movieId: number, subtitle: string, audio: string, continuePlaying: boolean): Promise<ResultResponse> {
    const movie = getMovie(eq(Movie.id, movieId));

    if (!movie) {
        return { success: false, message: "Movie not found." };
    }

    if (!movie.videoFile || !movie.folder || !movie.root) {
        return { success: false, message: "Movie file or folder is not set." };
    }

    const filePath = path.resolve(movie.root, movie.folder, movie.videoFile);
    const root = path.resolve(movie.root);

    if (!filePath.startsWith(root + path.sep)) {
        return { success: false, message: "Invalid file path" };
    }

    const startTime = continuePlaying ? movie.lastPlaytime || 0 : 0;
    const port = await getFreePort();
    const password = crypto.randomUUID();

    const args: string[] = [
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

        vlc.on("error", (err) => {
            console.error("Failed to start VLC:", err);
        });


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
        return {
            success: false,
            message: `Failed to play movie: ${(error as Error).message}`,
        };
    }
}

/**
 * Fetches detailed movie information from TMDB for a given movie ID and updates the movie record in the database.
 * @async
 * @param {number} movieId - The ID of the movie in the database to update.
 * @param {number} tmbdId - The TMDB ID of the movie to fetch information for.
 * @returns {Promise<ResultResponse>} A promise that resolves to a ResultResponse indicating success or failure of the operation.
 */
export async function changeMovie(movieId: number, tmbdId: number): Promise<ResultResponse> {
    const movieInfo = await getMovieInfo(tmbdId, movieId.toString());

    if (!movieInfo) return { success: false, message: `Failed to retrieve movie info for ID ${tmbdId}` };

    let duration = "00h 00m";
    let poster = "";
    let backdrop = "";

    if (movieInfo.poster_path) {
        try {
            poster = (await getTMDBImage(movieInfo.poster_path)).path;
        } catch (error) {
            console.warn(`Failed to fetch poster for movie with ID ${tmbdId}:`, error);
        }
    }

    if (movieInfo.backdrop_path) {
        try {
            backdrop = (await getTMDBImage(movieInfo.backdrop_path)).path;
        } catch (error) {
            console.warn(`Failed to fetch backdrop for movie with ID ${tmbdId}:`, error);
        }
    }

    if (movieInfo.runtime) {
        const hours = Math.floor(movieInfo.runtime / 60);
        const minutes = movieInfo.runtime % 60;
        duration = `${hours.toString().padStart(2, "0")}h ${minutes.toString().padStart(2, "0")}m`;
    }

    updateMovie(movieId, {
        tmbdId: movieInfo.id,
        title: movieInfo.title,
        originalTitle: movieInfo.original_title,
        originalLanguage: movieInfo.original_language,
        tagline: movieInfo.tagline,
        overview: movieInfo.overview,
        releaseDate: movieInfo.release_date,
        duration,
        voteAverage: movieInfo.vote_average,
        voteCount: movieInfo.vote_count,
        poster,
        genres: JSON.stringify(movieInfo.genres),
        countries: JSON.stringify(movieInfo.origin_country),
        backdrop
    });

    return { success: true, message: "Movie updated successfully" };
}

/**
 * Fetches a new poster for a given movie and updates the movie record in the database.
 * @async
 * @param {number} movieId - The ID of the movie in the database to update.
 * @param {string} imagePath - The path to the new poster image.
 * @param {string} type - The type of the image to change.
 * @returns {Promise<ResultResponse>} A promise that resolves to a ResultResponse indicating success or failure of the operation.
 */
export async function changeMovieImage(movieId: number, imagePath: string, type: string): Promise<ResultResponse> {
    const image = await getTMDBImage(imagePath);

    updateMovie(movieId, { [type]: image.path, [`${type}Filename`]: image.filename });

    return { success: true, message: `Movie ${type} updated successfully` };
}

export async function selectLocalMovieImage(movieId: number, sourcePath: string, type: string): Promise<ResultResponse> {
    if (type !== "poster" && type !== "backdrop") {
        return { success: false, message: "Invalid movie image type" };
    }

    const movie = getMovie(eq(Movie.id, movieId));

    if (!movie) {
        return { success: false, message: "Movie not found" };
    }

    const sourceFilePath = path.resolve(sourcePath);
    const extension = path.extname(sourceFilePath).toLowerCase();

    if (!IMAGE_EXTENSIONS.includes(extension)) {
        return { success: false, message: "Unsupported image file format" };
    }

    const directory = path.join(cacheRoot(), "images", "movies");
    const filename = `${movieId}-${type}-${path.basename(sourceFilePath)}`;
    const destination = path.join(directory, filename);

    try {
        await copyFile(sourceFilePath, destination);
    } catch (error) {
        return { success: false, message: `Failed to copy image file: ${error instanceof Error ? error.message : "Unknown error"}` };
    }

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

    if (!movie) {
        return { success: false, message: `Movie with ID ${movieId} not found` };
    }

    if (!movie.folder || !movie.root || !movie.videoFile) {
        return { success: false, message: "Movie folder, root, or video file is not set" };
    }

    const root = path.resolve(movie.root);
    const file = path.resolve(root, movie.folder, movie.videoFile);

    let ohashValue: string;

    try {
        ohashValue = ohash(file);
    } catch (error) {
        throw new Error(`Failed to compute ohash for file "${file}": ${error}`);
    }

    updateMovie(movieId, { ohash: ohashValue });

    return { success: true };
}



export async function addMovieManually(tmdbId: number, folderPath?: string): Promise<ResultResponse> {

    if (folderPath) {
        const folder = path.basename(folderPath);
        const root = path.dirname(folderPath);

        if (getMovie(and(eq(Movie.folder, folder), eq(Movie.root, root)))) {
            return { success: false, message: "This folder is already associated with another movie." };
        }
    }

    let movie: Movie;

    try {
        movie = await addMovie(folderPath, tmdbId);
    } catch (error) {
        return { success: false, message: `Failed to add movie: ${(error as Error).message}` };
    }

    if (movie.tmbdId) {
        const activities = getActivities(eq(Activity.mediaApiId, movie.tmbdId));
        if (activities.length > 0) {
            const movieUnlisted = getMovieUnlisted(eq(MovieUnlisted.id, activities[0].mediaId));

            if (!movieUnlisted) {
                return { success: false, message: "Failed to find unlisted movie entry" };
            }

            deleteMovieUnlisted(movieUnlisted.id);

            for (const activity of activities) {
                updateActivity(activity.id, {
                    mediaId: movie.id,
                    mediaApiId: movie.tmbdId,
                });
                if (activity.reviewId) {
                    const review = getReview(eq(Review.id, activity.reviewId));
                    if (review) {
                        updateReview(review.id, { mediaId: movie.id });
                        updateMovie(movie.id, { rating: review.rating });
                    }
                }
            }
        }
    }



    return { success: true, message: "Movie added successfully" };
}

export async function removeMovieEntry(movieId: number): Promise<ResultResponse> {
    const movie = getMovie(eq(Movie.id, movieId));

    if (!movie) return { success: false, message: "Movie not found" };

    const activities = getActivities(and(eq(Activity.mediaId, movie.id), eq(Activity.mediaApiId, (movie.tmbdId || movie.id))));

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
                mediaApiId: movieUnlisted.tmbdId,
            });
        }
    }

    try {
        deleteMovie(movieId);
    } catch (error) {
        return { success: false, message: `Failed to remove movie entry: ${(error as Error).message}` };
    }

    return { success: true, message: "Movie entry removed successfully" };
}


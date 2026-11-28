import path from "node:path";
import fs from "fs";
import { MovieDetails, MovieFolder, MovieImage, MovieMetadata } from "../types/movies";
import pLimit from "p-limit";
import { getJsonCache } from "./cache-service";
import { getConfig } from "./config-service";
import { Movie } from "../database/schema/movie";
import { saveMovie, getMovies as getMoviesDB, getMovie as getMovieDB } from "../database/services/movie-db-service";
import { getMovieCredits, getMovieImages, getMovieInfo, getMovieReviews, getSimilarMovies, getTMDBImage, searchMovies } from "./tmdb-service";
import { getMovieMetadata, getSubtitleLanguage } from "./metadata-service";
import { DownloadSource, SubtitleFile } from "../types/common";
import { getReviewsForMedia } from "../database/services/review-db-service";
import { TMDBCredits, TMDBDetails, TMDBResult, TMDBReview, TMDBReviews, TMDBSimilarMovies } from "../types/tmdb";
import { eq, isNull } from "drizzle-orm";
import { SUBTITLE_EXTENSIONS, VIDEO_EXTENSIONS } from "../utils/constants";

const config = getConfig();

const MOVIES_FOLDER = config.moviesFolder;
const preferredAudioLanguages = config.preferences.audioLanguage || ["eng"];
const preferredSubtitleLanguages = config.preferences.subtitleLanguage || ["eng"];


/**
 * Retrieves all movie data from the cache or fetches it from the movie folders if not already cached.
 * If the cache is empty or the update parameter is true, it fetches the data from the movie folders and updates the cache.
 * Otherwise, it retrieves the data from the cache.
 * @async
 * @param update - A boolean indicating whether to update the movie data.
 * @returns {Promise<Movie[]>} An array of movie data objects.
 */
export async function getMovies(update: boolean): Promise<Movie[]> {
  const movies = getMoviesDB();
  if (movies.length == 0 || update) return getMoviesFromFolder();
  else return movies;
}

/**
 * Fetches a specific movie from the database based on its ID.
 * @async
 * @param {number} id - The ID of the movie to fetch.
 * @returns {Promise<Movie | undefined>} A promise that resolves to the movie object if found, or undefined if not found.
 */
export async function getMovie(id: number): Promise<Movie | undefined> {
  const movie = getMovieDB(eq(Movie.id, id));
  return movie;
}

/**
 * Fetches the details of a specific movie from the database based on its ID.
 * @async
 * @param {number} id - The ID of the movie to fetch details for.
 * @returns {Promise<MovieDetails | undefined>} A promise that resolves to the movie details object if found, or undefined if not found.
 */
export async function getMovieDetails(id: number): Promise<MovieDetails | undefined> {
  const movie = getMovieDB(eq(Movie.id, id));

  if (!movie) return undefined;

  const myReviews = getReviewsForMedia(id, movie.tmbdId || movie.id);

  if (!movie.tmbdId) return {
    movie,
    myReviews,
  }

  let reviews: TMDBReview[] | undefined = (await getJsonCache<TMDBReviews>("movie-reviews", movie.cacheKey))?.results;
  if (!reviews) reviews = await getMovieReviews(movie.tmbdId, movie.cacheKey);

  let gallery: MovieImage[] = await getMovieImages(movie.tmbdId, "backdrop");
  gallery = gallery.filter((image) => image.language === null);

  let credits = await getJsonCache<TMDBCredits>("movie-credits", movie.cacheKey);
  if (!credits) credits = await getMovieCredits(movie.tmbdId, movie.cacheKey);

  const cast = credits?.cast.sort((a, b) => a.order - b.order).slice(0, 18) || [];

  const importantRoles = ["Writer", "Producer", "Executive Producer", "Screenplay"];
  const crew = [...(credits?.crew || [])].sort((a, b) => {
    const aIsDirector = a.job === "Director";
    const bIsDirector = b.job === "Director";

    if (aIsDirector && bIsDirector) return a.name.localeCompare(b.name);
    if (aIsDirector) return -1;
    if (bIsDirector) return 1;

    const aImportant = importantRoles.includes(a.job);
    const bImportant = importantRoles.includes(b.job);
    if (aImportant && !bImportant) return -1;
    if (!aImportant && bImportant) return 1;
    if (a.popularity === b.popularity) return a.name.localeCompare(b.name);
    return b.popularity - a.popularity;
  }).slice(0, 18) || [];

  let similar: TMDBResult[] | undefined = (await getJsonCache<TMDBSimilarMovies>("movie-similar", movie.cacheKey))?.results;
  if (!similar) similar = await getSimilarMovies(movie.tmbdId, movie.cacheKey);
  similar = similar.map((result) => {
    const existingMovie = getMovieDB(eq(Movie.tmbdId, result.id));
    if (existingMovie) return { ...result, library_id: existingMovie.id };
    return result;
  });

  return {
    movie: movie,
    myReviews: myReviews,
    reviews: reviews,
    gallery: gallery,
    cast: cast,
    crew: crew,
    similar: similar,
  };
}

/**
 * Retrieves all movie data from the movie folders and caches it. 
 * If the data is already cached, it retrieves it from the cache.
 * @async
 * @returns {Promise<Movie[]>} An array of movie data objects.
 */
async function getMoviesFromFolder(): Promise<Movie[]> {
  const movieFolders = await getMovieFolders();
  const limit = pLimit(5);
  const movies = await Promise.all(
    movieFolders.map((folder) =>
      limit(async () => {
        try {
          let movieData = getMovieDB(eq(Movie.folder, folder));
          if (!movieData) movieData = await addMovie(folder)
          return movieData;
        } catch (error) {
          console.error(`Failed to process movie folder "${folder}"`);
          return undefined;
        }
      }),
    ),
  ).then((results) => results.filter((movie: Movie | undefined) => movie !== undefined));
  const unlistedMovies = getMoviesDB(isNull(Movie.folder));
  movies.push(...unlistedMovies);
  return movies;
}

/**
 * Retrieves all movie folders from the specified movies directory.
 * @async
 * @returns {Promise<string[]>} An array of movie folder names. 
 */
async function getMovieFolders(): Promise<string[]> {
  const entries = await fs.promises.readdir(MOVIES_FOLDER, {
    withFileTypes: true,
  });

  return entries
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name);
}

/**
 * Formats an array of movie folder names into an array of MovieFolder objects.
 * @param {string} folder - The name of the movie folder to format.
 * @returns {MovieFolder | undefined} A MovieFolder object containing the folder path, name, video file, and optional subtitle file, or undefined if the folder is invalid.
 */
export function formatMovieFolder(folder: string, root?: string | null): MovieFolder | undefined {

  const folderPath = path.join(root || MOVIES_FOLDER, folder);

  const videoFiles = fs.readdirSync(folderPath).filter((file) => {
    const ext = path.extname(file).toLowerCase();
    return VIDEO_EXTENSIONS.includes(ext);
  });
  if (videoFiles.length === 0 || videoFiles.length > 1) return undefined;

  const videoFile = videoFiles[0];
  const subtitlesFiles = fs.readdirSync(folderPath).filter((file) => {
    const ext = path.extname(file).toLowerCase();
    return SUBTITLE_EXTENSIONS.includes(ext);
  });

  const torrentFiles = fs.readdirSync(folderPath).filter((file) => {
    const ext = path.extname(file).toLowerCase();
    return ext === ".torrent";
  });

  return {
    path: folderPath,
    root: root || MOVIES_FOLDER,
    name: folder,
    videoFile: videoFile,
    subtitlesFiles: subtitlesFiles,
    torrentFiles: torrentFiles,
  } as MovieFolder;

}

/**
 * Fetches the movie data for a given movie folder.
 * @async
 * @param {MovieFolder} folder - The formatted movie folder object containing the movie files
 * @returns {Promise<Movie>} The movie data object.
 */
export async function addMovie(folderPath?: string, tmdbId?: number): Promise<Movie> {

  let root: string | undefined;
  let folderName: string | undefined;

  if (folderPath && folderPath.includes(path.sep)) {
    root = path.dirname(folderPath);
    folderName = path.basename(folderPath);
  } else if (folderPath) {
    root = MOVIES_FOLDER;
    folderName = folderPath;
  }

  let folder: MovieFolder | undefined;

  if (folderPath) {
    folder = formatMovieFolder(folderName!, root);
  }

  if (!folder && !tmdbId) {
    throw new Error("Invalid folder path or TMDB ID");
  }

  const cacheKey = (folder?.name || tmdbId!.toString()).trim().toLowerCase();

  let movieInfo = await getJsonCache<TMDBDetails>("movies", cacheKey);

  if (!movieInfo) {
    if (tmdbId) {
      movieInfo = await getMovieInfo(tmdbId, cacheKey);
    } else {
      const results = await searchMovies(folder!.name);
      if (results.length > 0) movieInfo = await getMovieInfo(results[0].id, cacheKey);
    }
  }

  let poster = "";
  let backdrop = "";
  let duration = "";

  if (movieInfo && movieInfo.poster_path) {
    try {
      poster = (await getTMDBImage(movieInfo.poster_path)).path;
    } catch (error) {
      console.warn(`Failed to fetch poster for movie:`, error);
    }
  }

  if (movieInfo && movieInfo.backdrop_path) {
    try {
      backdrop = (await getTMDBImage(movieInfo.backdrop_path)).path;
    } catch (error) {
      console.warn(`Failed to fetch backdrop for movie:`, error);
    }
  }

  if (movieInfo && movieInfo.runtime) {
    const hours = Math.floor(movieInfo.runtime / 60);
    const minutes = movieInfo.runtime % 60;
    duration = `${hours.toString().padStart(2, "0")}h ${minutes.toString().padStart(2, "0")}m`;
  }

  const movieData: Partial<Movie> = {
    tmbdId: movieInfo?.id,
    title: movieInfo?.title,
    originalTitle: movieInfo?.original_title,
    originalLanguage: movieInfo?.original_language,
    tagline: movieInfo?.tagline,
    overview: movieInfo?.overview,
    releaseDate: movieInfo?.release_date,
    duration: duration,
    voteAverage: movieInfo?.vote_average,
    voteCount: movieInfo?.vote_count,
    poster: poster,
    posterFilename: movieInfo?.poster_path,
    backdrop: backdrop,
    backdropFilename: movieInfo?.backdrop_path,
    genres: JSON.stringify(movieInfo?.genres || []),
    countries: JSON.stringify(movieInfo?.origin_country || []),
  }

  if (!folder) {
    return saveMovie({
      cacheKey,
      ...movieData
    })
  }

  let metadata: MovieMetadata | undefined;

  try {
    metadata = await getMovieMetadata(folder.path, folder.videoFile);
  } catch (error) {
    console.error(`Failed to get metadata for movie "${folder.name}":`, error);
  }

  let subtitleFiles: SubtitleFile[] = [];

  if (folder.subtitlesFiles.length > 0) {
    subtitleFiles = folder.subtitlesFiles.map((subtitleFile, index) => {
      try {
        const language = getSubtitleLanguage(folder.path, subtitleFile);
        return {
          file: subtitleFile,
          language: `${language}-${index + 1}`,
        };
      } catch (error) {
        console.error(`Failed to read subtitle language for movie "${folder.name}" and subtitle file "${subtitleFile}":`, error);
        return {
          file: subtitleFile,
          language: `und-${index + 1}`,
        };
      }
    });
  }

  const selectPreferredLanguage = (available: string[], preferred: string[]): string => {
    for (let preferredLang of preferred) {
      if (preferredLang === "original") preferredLang = movieInfo?.original_language || "";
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

  if (folder.torrentFiles.length > 0) {
    sources = folder.torrentFiles.map((torrentFile) => ({
      type: "torrent",
      source: torrentFile,
    }));
  }

  return saveMovie({
    folder: folder.name,
    root: root,
    videoFile: folder.videoFile,
    subtitleFiles: JSON.stringify(subtitleFiles),
    sources: JSON.stringify(sources),
    resolution: JSON.stringify(metadata?.resolution || { tag: "", width: 0, height: 0 }),
    videoCodec: metadata?.videoCodec || "",
    audioCodecs: JSON.stringify(metadata?.audioCodecs || []),
    audioLanguages: JSON.stringify(metadata?.audioLanguages || []),
    subtitleLanguages: JSON.stringify(metadata?.subtitleLanguages || []),
    filesize: metadata?.filesize || 0,
    selectedAudioLanguage: selectedAudioLanguage,
    selectedSubtitleLanguage: selectedSubtitleLanguage,
    ohash: metadata?.ohash || "",
    cacheKey: cacheKey,
    ...movieData
  });
}

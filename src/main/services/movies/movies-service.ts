import path from "node:path";
import fs from "fs";
import { MovieDetails, MovieFolder, MovieImage } from "../../types/movies";
import pLimit from "p-limit";
import { getJsonCache } from "../cache-service";
import { getConfig } from "../config-service";
import { Movie } from "../../database/schema/movie";
import { saveMovie, getMovies as getMoviesDB, getMovie as getMovieDB, updateMovie as updateMovieDB } from "../../database/services/movie-db-service";
import { getMovieCredits, getMovieImages, getMovieInfo as getMovieTMDBInfo, getMovieReviews, getSimilarMovies, getTMDBImage, searchMovies } from "./tmdb-service";
import { getSubtitleLanguage, getVideoMetadata } from "../metadata-service";
import { DownloadSource, SubtitleFile, VideoMetadata } from "../../types/common";
import { getReviewsForMedia } from "../../database/services/review-db-service";
import { TMDBCredits, TMDBDetails, TMDBResult, TMDBReview, TMDBReviews, TMDBSimilarMovies } from "../../types/tmdb";
import { eq, isNull } from "drizzle-orm";
import { SUBTITLE_EXTENSIONS, VIDEO_EXTENSIONS } from "../../utils/constants";

const config = getConfig();

const MOVIES_FOLDER = config.moviesFolder;
const preferredAudioLanguages = config.preferences.audioLanguage || ["eng"];
const preferredSubtitleLanguages = config.preferences.subtitleLanguage || ["eng"];

export async function getMovies(update: boolean): Promise<Movie[]> {
  const movies = getMoviesDB();
  if (movies.length == 0 || update) return getMoviesFromFolder();
  else return movies;
}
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

  const cast = credits?.cast.sort((a, b) => a.order - b.order) || [];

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
  }) || [];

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

async function getMovieFolders(): Promise<string[]> {
  const entries = await fs.promises.readdir(MOVIES_FOLDER, {
    withFileTypes: true,
  });

  return entries
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name);
}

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
  };
}

export async function getMovieInfo(folderName: string, tmdbId?: number): Promise<{ cacheKey: string; movieInfo?: TMDBDetails }> {
  const cacheKey = (folderName || tmdbId?.toString() || "unknown").trim().toLowerCase();
  let movieInfo = await getJsonCache<TMDBDetails>("movies", cacheKey);

  if (!movieInfo) {
    if (tmdbId) {
      movieInfo = await getMovieTMDBInfo(tmdbId, cacheKey);
    } else if (folderName) {
      const results = await searchMovies(folderName);
      if (results.length > 0) movieInfo = await getMovieTMDBInfo(results[0].id, cacheKey);
    }
  }

  return { cacheKey, movieInfo };
}

export async function getMovieMetadata(folder: MovieFolder, movieInfo?: TMDBDetails): Promise<Partial<Movie>> {
  let metadata: VideoMetadata | undefined;
  try {
    metadata = await getVideoMetadata(folder.path, folder.videoFile);
  } catch (error) {
    console.error(`Failed to get metadata for movie "${folder.name}":`, error);
  }

  const subtitleFiles: SubtitleFile[] = folder.subtitlesFiles.map((file, index) => {
    try {
      return { file, language: `${getSubtitleLanguage(folder.path, file)}-${index + 1}` };
    } catch (error) {
      console.error(`Failed to read subtitle language for movie "${folder.name}" and subtitle file "${file}":`, error);
      return { file, language: `und-${index + 1}` };
    }
  });

  const chooseLanguage = (available: string[], preferred: string[]): string => {
    for (let preferredLanguage of preferred) {
      if (preferredLanguage === "original") preferredLanguage = movieInfo?.original_language || "";
      const match = available.find((language) => language.split("-")[0] === preferredLanguage);
      if (match) return match;
    }
    return available[0] || "";
  };

  const audioLanguages = metadata?.audioLanguages || [];
  const subtitleLanguages = [...new Set([...subtitleFiles.map((item) => item.language), ...(metadata?.subtitleLanguages || [])])];
  const sources: DownloadSource[] = folder.torrentFiles.map((source) => ({ type: "torrent", source }));

  return {
    folder: folder.name,
    root: folder.root,
    videoFile: folder.videoFile,
    subtitleFiles: JSON.stringify(subtitleFiles),
    sources: JSON.stringify(sources),
    resolution: JSON.stringify(metadata?.resolution || { tag: "", width: 0, height: 0 }),
    videoCodec: metadata?.videoCodec || "",
    audioCodecs: JSON.stringify(metadata?.audioCodecs || []),
    audioLanguages: JSON.stringify(audioLanguages),
    subtitleLanguages: JSON.stringify(metadata?.subtitleLanguages || []),
    filesize: metadata?.filesize || 0,
    selectedAudioLanguage: chooseLanguage(audioLanguages, preferredAudioLanguages),
    selectedSubtitleLanguage: chooseLanguage(subtitleLanguages, preferredSubtitleLanguages),
    ohash: metadata?.ohash || "",
  };
}

export async function formatMovieInfo(movieInfo?: TMDBDetails): Promise<Partial<Movie>> {
  let poster = "";
  let backdrop = "";

  if (movieInfo?.poster_path) {
    try { poster = (await getTMDBImage(movieInfo.poster_path)).path; }
    catch (error) { console.warn("Failed to fetch movie poster:", error); }
  }

  if (movieInfo?.backdrop_path) {
    try { backdrop = (await getTMDBImage(movieInfo.backdrop_path)).path; }
    catch (error) { console.warn("Failed to fetch movie backdrop:", error); }
  }

  const runtime = movieInfo?.runtime || 0;
  const duration = runtime ? `${Math.floor(runtime / 60).toString().padStart(2, "0")}h ${(runtime % 60).toString().padStart(2, "0")}m` : "";

  return {
    tmbdId: movieInfo?.id,
    title: movieInfo?.title,
    originalTitle: movieInfo?.original_title,
    originalLanguage: movieInfo?.original_language,
    tagline: movieInfo?.tagline,
    overview: movieInfo?.overview,
    releaseDate: movieInfo?.release_date,
    duration,
    voteAverage: movieInfo?.vote_average,
    voteCount: movieInfo?.vote_count,
    poster,
    posterFilename: movieInfo?.poster_path,
    backdrop,
    backdropFilename: movieInfo?.backdrop_path,
    genres: JSON.stringify(movieInfo?.genres || []),
    countries: JSON.stringify(movieInfo?.origin_country || []),
  };
}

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
    throw new Error("Invalid folder path or TMDB ID was not provided.");
  }

  const { cacheKey, movieInfo } = await getMovieInfo(folder?.name || "", tmdbId);

  const movieData = await formatMovieInfo(movieInfo);

  if (!folder) {
    const existingUnlisted = movieInfo?.id
      ? getMoviesDB(eq(Movie.tmbdId, movieInfo.id)).find((existing) => !existing.folder)
      : undefined;
    if (existingUnlisted) {
      const updated = updateMovieDB(existingUnlisted.id, { cacheKey, ...movieData });
      if (updated) return updated;
    }

    return saveMovie({
      cacheKey,
      ...movieData
    })
  }
  const metadata = await getMovieMetadata(folder, movieInfo);
  const movieDataWithMetadata = { cacheKey, ...movieData, ...metadata };

  const existingUnlisted = movieInfo?.id
    ? getMoviesDB(eq(Movie.tmbdId, movieInfo.id)).find((existing) => !existing.folder)
    : undefined;
  if (existingUnlisted) {
    const updated = updateMovieDB(existingUnlisted.id, movieDataWithMetadata);
    if (updated) return updated;
  }

  return saveMovie(movieDataWithMetadata);
}

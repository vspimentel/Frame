import path from "node:path";
import fs from "fs";
import { MovieDetails, MovieFolder } from "../../types/movies";
import pLimit from "p-limit";
import { readSafeCache } from "../cache-service";
import { getConfig } from "../config-service";
import { Movie } from "../../database/schema/movie";
import { saveMovie, getMovies as getMoviesDB, getMovie as getMovieDB, updateMovie as updateMovieDB } from "../../database/services/movie-db-service";
import { getMovieCredits, getMovieImages as getMovieTMDBImages, getMovieInfo as getMovieTMDBInfo, getMovieReviews, getSimilarMovies, searchMovies, formatMovieImages, pickBestMatch } from "./tmdb-movie-service";
import { getSubtitleLanguage, getVideoMetadata } from "../metadata-service";
import { DownloadSource, SubtitleFile, VideoMetadata } from "../../types/common";
import { getReviewsForMedia } from "../../database/services/review-db-service";
import { FormattedTMDBImage, TMDBCredits, TMDBDetails, TMDBImages, TMDBMovieResult, TMDBReviews, TMDBSimilarMovies } from "../../types/tmdb";
import { eq } from "drizzle-orm";
import { SUBTITLE_EXTENSIONS, VIDEO_EXTENSIONS } from "../../utils/constants";
import { getImage } from "../../utils/common";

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

  const tmdbId = movie.tmbdId;
  const cacheKey = movie.cacheKey;

  const [reviews, galleryImages, credits, similarResults] = await Promise.all([
    (await readSafeCache<TMDBReviews>("movie-reviews", cacheKey)) ?? await getMovieReviews(tmdbId, cacheKey),
    (await readSafeCache<TMDBImages>("movie-images", cacheKey)) ?? await getMovieTMDBImages(tmdbId),
    (await readSafeCache<TMDBCredits>("movie-credits", cacheKey)) ?? await getMovieCredits(tmdbId, cacheKey),
    (await readSafeCache<TMDBSimilarMovies>("movie-similar", cacheKey)) ?? await getSimilarMovies(tmdbId, cacheKey),
  ]);

  const formattedGalleryImages = formatMovieImages(galleryImages?.posters ?? [], "poster");

  const gallery: FormattedTMDBImage[] = formattedGalleryImages.filter((image) => image.language === null);

  const cast = [...(credits?.cast ?? [])].sort((a, b) => a.order - b.order);

  const importantRoles = ["Writer", "Producer", "Executive Producer", "Screenplay"];
  const crew = [...(credits?.crew ?? [])].sort((a, b) => {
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
  });

  const similar: TMDBMovieResult[] = (similarResults.results ?? []).map((result) => {
    const existingMovie = getMovieDB(eq(Movie.tmbdId, result.id));
    if (existingMovie) return { ...result, library_id: existingMovie.id };
    return result;
  });

  return {
    movie: movie,
    myReviews: myReviews,
    reviews: reviews.results ?? [],
    gallery: gallery,
    cast: cast,
    crew: crew,
    similar: similar,
  };
}

async function getMoviesFromFolder(): Promise<Movie[]> {
  const movieFolders = await getMovieFolders();
  const limit = pLimit(5);

  await Promise.all(
    movieFolders.map((folder) =>
      limit(async () => {
        try {
          if (!getMovieDB(eq(Movie.folder, folder))) await addMovie(folder);
        } catch (error) {
          console.error(`Failed to process movie folder "${folder}":`, error);
        }
      }),
    ),
  );

  return getMoviesDB();
}

async function getMovieFolders(): Promise<string[]> {
  if (!MOVIES_FOLDER) return [];

  const entries = await fs.promises.readdir(MOVIES_FOLDER, {
    withFileTypes: true,
  });

  return entries
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name);
}

export function formatMovieFolder(folder: string, root?: string | null): MovieFolder | undefined {
  const folderPath = path.join(root || MOVIES_FOLDER, folder);
  let files: string[];
  try {
    files = fs.readdirSync(folderPath, { withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map((entry) => entry.name);
  } catch {
    return undefined;
  }

  const withExtension = (extensions: string[]) =>
    files.filter((file) => extensions.includes(path.extname(file).toLowerCase()));

  const videoFiles = withExtension(VIDEO_EXTENSIONS);
  if (videoFiles.length !== 1) return undefined;

  return {
    path: folderPath,
    root: root || MOVIES_FOLDER,
    name: folder,
    videoFile: videoFiles[0],
    subtitlesFiles: withExtension(SUBTITLE_EXTENSIONS),
    torrentFiles: withExtension([".torrent"]),
  };
}

export async function getMovieInfo(folderName?: string, tmdbId?: number): Promise<{ cacheKey: string; movieInfo?: TMDBDetails }> {
  const cacheKey = (folderName || tmdbId?.toString() || "unknown").trim().toLowerCase();

  let movieInfo = await readSafeCache<TMDBDetails>("movies", cacheKey);

  if (movieInfo) console.log(`Cache hit for movie info with cacheKey: ${cacheKey}`);

  if (tmdbId && movieInfo && movieInfo.id !== tmdbId) movieInfo = undefined;

  if (!movieInfo) {
    if (tmdbId) {
      movieInfo = await getMovieTMDBInfo(tmdbId, cacheKey);
    } else if (folderName) {
      const results = await searchMovies(folderName);
      const pick = pickBestMatch(folderName, results);
      if (results.length > 0) movieInfo = await getMovieTMDBInfo(pick!.id, cacheKey);
    }
  }

  return { cacheKey, movieInfo };
}

export async function formatMovieInfo(movieInfo?: TMDBDetails): Promise<Partial<Movie>> {
  let poster = "";
  let backdrop = "";

  if (movieInfo?.poster_path) {
    try { poster = (await getImage(`https://image.tmdb.org/t/p/original${movieInfo.poster_path}`, "movies")); }
    catch (error) { console.warn("Failed to fetch movie poster:", error); }
  }

  if (movieInfo?.backdrop_path) {
    try { backdrop = (await getImage(`https://image.tmdb.org/t/p/original${movieInfo.backdrop_path}`, "movies")); }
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

export async function addMovie(folderPath?: string, tmdbId?: number): Promise<Movie> {
  let root: string | undefined;
  let folderName: string | undefined;

  if (folderPath && path.isAbsolute(folderPath)) {
    root = path.dirname(folderPath);
    folderName = path.basename(folderPath);
  } else if (folderPath) {
    root = MOVIES_FOLDER;
    folderName = folderPath;
  }

  let folder: MovieFolder | undefined;

  if (folderPath) {
    folder = formatMovieFolder(folderName!, root);
    if (!folder) throw new Error("Invalid movie folder: it must exist and contain exactly one video file.");
  }

  if (!folder && !tmdbId) {
    throw new Error("A valid folder or a TMDB ID is required.");
  }

  const { cacheKey, movieInfo } = await getMovieInfo(folder?.name || "", tmdbId);

  const movieData = await formatMovieInfo(movieInfo);

  const sameMovie = movieInfo?.id ? getMoviesDB(eq(Movie.tmbdId, movieInfo.id)) : [];

  if (!folder) {
    if (sameMovie.length > 0) throw new Error("This movie is already in your library.");

    return saveMovie({
      ...movieData,
      cacheKey,
    });
  }

  const metadata = await getMovieMetadata(folder, movieInfo);
  const movieDataWithMetadata = { ...movieData, ...metadata, cacheKey };

  const existingUnlisted = sameMovie.find((existing) => !existing.folder);
  if (existingUnlisted) {
    const updated = updateMovieDB(existingUnlisted.id, movieDataWithMetadata);
    if (updated) return updated;
  }

  return saveMovie(movieDataWithMetadata);
}

export async function getMovieImages(tmdbId: number, type: string): Promise<FormattedTMDBImage[]> {
  const images = await getMovieTMDBImages(tmdbId);
  return formatMovieImages(images[`${type}s` as keyof typeof images], type as "poster" | "backdrop");
}

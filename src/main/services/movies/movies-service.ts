import path from "node:path";
import fs from "fs";
import { MovieDetails, MovieFolder } from "../../types/movies";
import pLimit from "p-limit";
import { readSafeCache } from "../cache-service";
import { getConfig } from "../config-service";
import { Movie } from "../../database/schema/movie";
import { saveMovie, getMovies as getMoviesDB, getMovie as getMovieDB, updateMovie as updateMovieDB, updateMovie } from "../../database/services/movie-db-service";
import { getMovieCredits, getMovieImages as getMovieTMDBImages, getMovieInfo as getMovieTMDBInfo, getMovieReviews, getSimilarMovies, searchMovies, formatMovieImages, pickBestMatch } from "./tmdb-movie-service";
import { getSubtitleLanguage, getVideoMetadata } from "../metadata-service";
import { DownloadSource, SubtitleFile, VideoMetadata } from "../../types/common";
import { getReview, getReviewsForMedia, updateReview } from "../../database/services/review-db-service";
import { FormattedTMDBImage, TMDBCredits, TMDBImages, TMDBMovieDetails, TMDBMovieResult, TMDBReviews, TMDBSimilarMovies } from "../../types/tmdb";
import { eq } from "drizzle-orm";
import { SUBTITLE_EXTENSIONS, VIDEO_EXTENSIONS } from "../../utils/constants";
import { getImage } from "../../utils/common";
import { validators } from "../../actions/general";
import { getActivities, updateActivity } from "../../database/services/activity-db-service";
import { Activity } from "../../database/schema/activity";
import { MovieUnlisted } from "../../database/schema/movies-unlisted";
import { deleteMovieUnlisted, getMovieUnlisted } from "../../database/services/movie-unlisted-db-service";
import { Review } from "../../database/schema/review";
import { EpisodeGroup } from "../../database/schema/episode-groups";
import { getEpisodeGroups } from "../../database/services/episode-group-db-service";
import { getEpisodes } from "../../database/services/episode-db-service";
import { Episode } from "../../database/schema/episodes";

export async function getMovies(update: boolean): Promise<Movie[]> {
  const TMDB_KEY = getConfig().tmdbApiKey;

  if (!TMDB_KEY) return getMoviesDB();

  const movies = getMoviesDB();
  if (movies.length == 0 || update) return getMoviesFromFolder();
  else return movies;
}

export async function getMovieDetails(id: number): Promise<MovieDetails | undefined> {
  const movie = getMovieDB(eq(Movie.id, id));

  if (!movie) return undefined;

  const myReviews = getReviewsForMedia(id, movie.tmbdId || movie.id);
  const extras = getEpisodes(eq(Episode.mediaId, id));
  const episodeGroups = getEpisodeGroups(eq(EpisodeGroup.mediaId, id));

  if (!movie.tmbdId) return {
    movie,
    myReviews,
    extras,
    episodeGroups,
  }

  const tmdbId = movie.tmbdId;

  const [reviews, galleryImages, credits, similarResults] = await Promise.all([
    (await readSafeCache<TMDBReviews>("movie-reviews", String(tmdbId))) ?? await getMovieReviews(tmdbId),
    (await readSafeCache<TMDBImages>("movie-images", String(tmdbId))) ?? await getMovieTMDBImages(tmdbId),
    (await readSafeCache<TMDBCredits>("movie-credits", String(tmdbId))) ?? await getMovieCredits(tmdbId),
    (await readSafeCache<TMDBSimilarMovies>("movie-similar", String(tmdbId))) ?? await getSimilarMovies(tmdbId),
  ]);

  const formattedGalleryImages = formatMovieImages(galleryImages.backdrops ?? [], "backdrop");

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

  const similar: TMDBMovieResult[] = (similarResults.results?.slice(0, 10) ?? []).map((result) => {
    const existingMovie = getMovieDB(eq(Movie.tmbdId, result.id));
    if (existingMovie) return { ...result, library_id: existingMovie.id };
    return result;
  });

  return {
    movie: movie,
    myReviews: myReviews,
    extras: extras,
    episodeGroups: episodeGroups,
    reviews: reviews.results ?? [],
    gallery: gallery,
    cast: cast,
    crew: crew,
    similar: similar,
  };
}

export async function getMovieExtraFiles(movieId: number): Promise<string[]> {
  const movie = getMovieDB(eq(Movie.id, movieId));
  if (!movie) throw new Error(`Movie with ID ${movieId} not found.`);
  if (!movie.folder) return [];

  const folder = formatMovieFolder(movie.folder, movie.root);
  if (!folder) return [];

  return folder.videoFiles.filter((file) => file !== movie.videoFile);
}

async function getMoviesFromFolder(): Promise<Movie[]> {
  const movieFolders = await getMovieFolders();
  const limit = pLimit(5);

  await Promise.all(
    movieFolders.map((folder) =>
      limit(async () => {
        try { if (!getMovieDB(eq(Movie.folder, folder))) await addMovie(folder); }
        catch (error) { console.error(`Failed to process movie folder "${folder}":`, error); }
      }),
    ),
  );

  return getMoviesDB();
}

async function getMovieFolders(): Promise<string[]> {
  const MOVIES_FOLDER = getConfig().moviesFolder;

  if (!MOVIES_FOLDER) return [];

  const entries = await fs.promises.readdir(MOVIES_FOLDER, {
    withFileTypes: true,
  });

  return entries
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name);
}

export function formatMovieFolder(folder: string, root?: string | null): MovieFolder | undefined {
  const MOVIES_FOLDER = getConfig().moviesFolder;

  const folderPath = path.join(root || MOVIES_FOLDER, folder);

  if (!validators["movie"](folderPath)) return undefined;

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
  const largestVideoFile = videoFiles.sort((a, b) => {
    const aSize = fs.statSync(path.join(folderPath, a)).size;
    const bSize = fs.statSync(path.join(folderPath, b)).size;
    return bSize - aSize;
  })[0];

  return {
    path: folderPath,
    root: root || MOVIES_FOLDER,
    name: folder,
    videoFile: largestVideoFile,
    videoFiles: videoFiles,
    subtitleFiles: withExtension(SUBTITLE_EXTENSIONS),
    torrentFiles: withExtension([".torrent"]),
  };
}

export async function getMovieInfo(folderName?: string, tmdbId?: number): Promise<TMDBMovieDetails | undefined> {
  let movieInfo = await readSafeCache<TMDBMovieDetails>("movies", String(tmdbId));

  if (tmdbId && movieInfo && movieInfo.id !== tmdbId) movieInfo = undefined;

  if (!movieInfo) {
    if (tmdbId) {
      movieInfo = await getMovieTMDBInfo(tmdbId);
    } else if (folderName) {
      const results = await searchMovies(folderName);
      const pick = pickBestMatch(folderName, results);
      if (results.length > 0) movieInfo = await getMovieTMDBInfo(pick!.id);
    }
  }

  return movieInfo;
}

export async function formatMovieInfo(movieInfo?: TMDBMovieDetails): Promise<Partial<Movie>> {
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

  return {
    tmbdId: movieInfo?.id,
    title: movieInfo?.title,
    originalTitle: movieInfo?.original_title,
    originalLanguage: movieInfo?.original_language,
    tagline: movieInfo?.tagline,
    overview: movieInfo?.overview,
    releaseDate: movieInfo?.release_date,
    duration: movieInfo?.runtime,
    poster,
    posterFilename: movieInfo?.poster_path,
    backdrop,
    backdropFilename: movieInfo?.backdrop_path,
    genres: JSON.stringify(movieInfo?.genres || []),
    countries: JSON.stringify(movieInfo?.origin_country || []),
  };
}

export function chooseLanguage(available: string[], preferred: string[], originalLanguage?: string): string {
  for (let preferredLanguage of preferred) {
    if (preferredLanguage === "original") preferredLanguage = originalLanguage || "";
    const match = available.find((language) => language.split("-")[0] === preferredLanguage);
    if (match) return match;
  }
  return available[0] || "";
};

export async function getMovieMetadata(folder: MovieFolder, originalLanguage?: string): Promise<Partial<Movie>> {
  const preferredAudioLanguages = getConfig().moviePreferences.audioLanguage || ["eng"];
  const preferredSubtitleLanguages = getConfig().moviePreferences.subtitleLanguage || ["eng"];

  let metadata: VideoMetadata | undefined;

  try { metadata = await getVideoMetadata(folder.path, folder.videoFile); }
  catch (error) { console.error(`Failed to get metadata for movie "${folder.name}":`, error); }

  const subtitleFiles: SubtitleFile[] = folder.subtitleFiles.map((file, index) => {
    try { return { file, language: `${getSubtitleLanguage(folder.path, file)}-${index + 1}` }; }
    catch (error) { return { file, language: `und-${index + 1}` }; }
  });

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
    selectedAudioLanguage: chooseLanguage(audioLanguages, preferredAudioLanguages, originalLanguage),
    selectedSubtitleLanguage: chooseLanguage(subtitleLanguages, preferredSubtitleLanguages, originalLanguage),
    ohash: metadata?.ohash || "",
  };
}

export async function updateActivities(movie: Movie): Promise<void> {
  const activities = getActivities(eq(Activity.mediaApiId, movie.tmbdId!));
  if (activities.length > 0) {
    const movieUnlisted = getMovieUnlisted(eq(MovieUnlisted.id, activities[0].mediaId));

    if (!movieUnlisted) throw new Error("Failed to find unlisted movie entry");

    deleteMovieUnlisted(movieUnlisted.id);

    const sortedActivities = activities.sort(
      (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime(),
    );

    let latestReview: Review | undefined;

    for (const activity of sortedActivities) {
      updateActivity(activity.id, {
        mediaId: movie.id,
        mediaApiId: movie.tmbdId,
      });
      if (activity.reviewId) {
        const review = getReview(eq(Review.id, activity.reviewId));
        if (review) {
          updateReview(review.id, { mediaId: movie.id });
          latestReview = review;
        }
      }
    }

    if (latestReview) {
      updateMovieDB(movie.id, { rating: latestReview.rating });
    }
  }
}
export async function addMovie(folderPath?: string, tmdbId?: number): Promise<Movie> {
  const MOVIES_FOLDER = getConfig().moviesFolder;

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

  const movieInfo = await getMovieInfo(folder?.name || "", tmdbId);

  const movieData = await formatMovieInfo(movieInfo);

  const sameMovie = movieInfo?.id ? getMovieDB(eq(Movie.tmbdId, movieInfo.id)) : undefined;

  let newMovie: Movie | undefined;
  if (!folder) {
    if (sameMovie) throw new Error("This movie is already in your library.");
    newMovie = saveMovie(movieData);
  } else {
    const metadata = await getMovieMetadata(folder, movieInfo?.original_language);
    const movieDataWithMetadata = { ...movieData, ...metadata };

    if (sameMovie && !sameMovie.folder) {
      const updated = updateMovieDB(sameMovie.id, movieDataWithMetadata);
      if (updated) return updated;
    }
    newMovie = saveMovie(movieDataWithMetadata);
  }

  if (newMovie.tmbdId) await updateActivities(newMovie);

  return newMovie;
}

export async function getMovieImages(tmdbId: number, type: string): Promise<FormattedTMDBImage[]> {
  const images = await getMovieTMDBImages(tmdbId);
  return formatMovieImages(images[`${type}s` as keyof typeof images], type as "poster" | "backdrop");
}

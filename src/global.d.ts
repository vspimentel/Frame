import type { ResultResponse } from "./main/types/common";
import type { LetterboxdReview, LetterboxdImportResult } from "./main/types/letterboxd";
import type { MovieDetails, MovieImage, PlaybackResult } from "./main/types/movies";
import type { OpenSubtitlesSearchResult } from "./main/types/open-subtitles";
import type { FormattedTMDBImage, TMBDResult } from "./main/types/tmdb";
import type { AppConfig, MediaCounts } from "./renderer/types/common";
import type { Movie } from "./renderer/types/movies";
import type { AppConfig } from "./main/types/common";
import type { Anime } from "#types/anime";
import type { AnimeDetails } from "./main/types/anime";

declare module "*.css";

export { };

declare global {
  type UnsubscribeFunction = () => void;

  type EventRequestMapping = {
    // Window controls
    windowMinimize: void;
    windowToggleMaximize: void;
    windowClose: void;
    windowIsMaximized: void;

    // General services
    getConfig: void;
    setConfig: { config: string };
    openLocalFile: { library: string; folder: string; filename: string, root?: string };
    openExternalLink: { url: string };
    openFolder: { library: string; folder: string, root?: string };
    getFilePath: { sourcePath: string };
    selectDirectory: { validateFor?: string };
    getMediaCounts: void;

    // Movie services
    getMovies: { update: boolean };
    getMovieDetails: { id: number };
    searchMovies: { title: string };
    getMovieImages: { tmbdId: number; type: string };
    getTrendingMovies: void;

    // Anime services
    getAnimeList: void;
    getAnimeDetails: { id: number };
    getAnimeImages: { tmbdId: number; format: string; type: string };

    // Options services
    isLoggedInToLetterboxd: void;
    loginToLetterboxd: void;
    logoutFromLetterboxd: void;
    importDataFromLetterboxd: void;
    makeReviewOnLetterboxd: { movieId: number };
    letterboxdReviewSubmitted: void;

    // Activity services
    getActivities: { page: number; pageSize: number, filters: string };

    // Movie actions
    playMovie: { movieId: number; subtitleLanguage: string, audioLanguage: string, continuePlaying: boolean };
    changeMovie: { movieId: number; tmbdId: number };
    changeMovieImage: { movieId: number; imagePath: string; type: string };
    selectLocalMovieImage: { movieId: number; sourcePath: string; type: string };
    changeAnimeImage: { animeId: number; imagePath: string; type: "poster" | "backdrop" };
    selectLocalAnimeImage: { animeId: number; sourcePath: string; type: "poster" | "backdrop" };
    updateMovieFiles: { movieId: number; };
    calculateMovieHash: { movieId: number };
    addMovieManually: { folderPath?: string; tmdbId: number };
    addFolder: { movieId: number; folderPath: string };
    removeMovieEntry: { movieId: number };

    // Subtitles actions
    searchSubtitles: { movieId: number; language: string };
    addSubtitleFile: { movieId: number; sourcePath: string };
    testSubtitle: { movieId: number; subtitleFileId: number };
    saveSubtitleFile: { movieId: number; subtitleFileId: number; subtitleFileName: string };

    // Source actions
    addTorrentFile: { movieId: number; sourcePath: string };
    addDownloadLink: { movieId: number; link: string };
    deleteSource: { movieId: number; sourceType: string; sourceValue: string };

    // Activity actions
    makeLocalReview: { reviewInput: string, activityId?: number };
    updateLocalReview: { reviewInput: string };
    deleteLocalReview: { activityId: number };
    deleteActivity: { activityId: number };

    // Movie events
    movieClosed: {};
  };

  type EventPayloadMapping = {
    // Window controls
    windowMinimize: boolean;
    windowToggleMaximize: boolean;
    windowClose: boolean;
    windowIsMaximized: boolean;

    // General services
    getConfig: AppConfig;
    setConfig: ResultResponse
    openLocalFile: ResultResponse;
    openExternalLink: ResultResponse;
    openFolder: ResultResponse;
    getFilePath: string;
    selectDirectory: string;
    getMediaCounts: MediaCounts;

    // Movie services
    getMovies: Movie[];
    getMovieDetails: MovieDetails | undefined;
    searchMovies: TMBDResult[];
    getMovieImages: FormattedTMDBImage[];
    getTrendingMovies: TMBDResult[];

    // Anime services
    getAnimeList: Anime[];
    getAnimeDetails: AnimeDetails | undefined;
    getAnimeImages: FormattedTMDBImage[];

    // Options services
    isLoggedInToLetterboxd: string | null;
    loginToLetterboxd: string | null;
    logoutFromLetterboxd: void;
    importDataFromLetterboxd: LetterboxdImportResult;
    makeReviewOnLetterboxd: ResultResponse;
    letterboxdReviewSubmitted: LetterboxdReview;

    // Activity services
    getActivities: Activity[];

    // Movie actions
    playMovie: ResultResponse;
    changeMovie: ResultResponse;
    changeMovieImage: ResultResponse;
    selectLocalMovieImage: ResultResponse;
    changeAnimeImage: ResultResponse;
    selectLocalAnimeImage: ResultResponse;
    updateMovieFiles: ResultResponse;
    calculateMovieHash: ResultResponse;
    addMovieManually: ResultResponse;
    addFolder: ResultResponse;
    removeMovieEntry: ResultResponse;

    // Subtitles actions
    searchSubtitles: OpenSubtitlesSearchResult;
    addSubtitleFile: ResultResponse;
    testSubtitle: ResultResponse;
    saveSubtitleFile: ResultResponse;

    // Source actions
    addTorrentFile: ResultResponse;
    addDownloadLink: ResultResponse;
    deleteSource: ResultResponse;

    // Activity actions
    makeLocalReview: ResultResponse;
    updateLocalReview: ResultResponse;
    deleteLocalReview: ResultResponse;
    deleteActivity: ResultResponse;

    // Movie events
    movieClosed: PlaybackResult;
  };

  interface ElectronApi {
    // Window controls
    windowMinimize: () => Promise<boolean>;
    windowToggleMaximize: () => Promise<boolean>;
    windowClose: () => Promise<boolean>;
    windowIsMaximized: () => Promise<boolean>;

    // General services
    getConfig: () => Promise<AppConfig>;
    setConfig: (config: string) => Promise<ResultResponse>;
    openLocalFile: (library: string, folder: string, filename: string, root?: string) => Promise<ResultResponse>;
    openExternalLink: (url: string) => Promise<ResultResponse>;
    openFolder: (library: string, folder: string, root?: string) => Promise<ResultResponse>;
    getFilePath: (file: File) => Promise<string>;
    selectDirectory: (validateFor?: string) => Promise<string>;
    getMediaCounts: () => Promise<MediaCounts>;


    // Movie services
    getMovieDetails: (id: number) => Promise<MovieDetails | undefined>;
    getMovies: (update: boolean) => Promise<Movie[]>;
    getMovieImages: (tmbdId: number, type: string) => Promise<FormattedTMDBImage[]>;
    searchMovies: (title: string) => Promise<TMBDResult[]>;
    getTrendingMovies: () => Promise<TMBDResult[]>;

    // Anime services
    getAnimeList: () => Promise<Anime[]>;
    getAnimeDetails: (id: number) => Promise<AnimeDetails | undefined>;
    getAnimeImages: (tmbdId: number, format: string, type: string) => Promise<FormattedTMDBImage[]>;

    // Options services
    isLoggedInToLetterboxd: () => Promise<string | null>;
    loginToLetterboxd: () => Promise<string | null>;
    logoutFromLetterboxd: () => Promise<void>;
    importDataFromLetterboxd: () => Promise<LetterboxdImportResult>;
    makeReviewOnLetterboxd: (movieId: number) => Promise<ResultResponse>;

    // Activity services
    getActivities: (page: number, pageSize: number, filters: string) => Promise<Activity[]>;

    // Movie actions
    playMovie: (movieId: number, subtitleLanguage: string, audioLanguage: string, continuePlaying: boolean) => Promise<ResultResponse>;
    changeMovie: (movieId: number, tmbdId: number) => Promise<ResultResponse>;
    changeMovieImage: (movieId: number, imagePath: string, type: string) => Promise<ResultResponse>;
    selectLocalMovieImage: (movieId: number, image: File, type: string) => Promise<ResultResponse>;
    changeAnimeImage: (animeId: number, imagePath: string, type: "poster" | "backdrop") => Promise<ResultResponse>;
    selectLocalAnimeImage: (animeId: number, image: File, type: "poster" | "backdrop") => Promise<ResultResponse>;
    updateMovieFiles: (movieId: number) => Promise<ResultResponse>;
    calculateMovieHash: (movieId: number) => Promise<ResultResponse>;
    addMovieManually: (tmdbId: number, folderPath?: string) => Promise<ResultResponse>;
    addFolder: (movieId: number, folderPath: string) => Promise<ResultResponse>;
    removeMovieEntry: (movieId: number) => Promise<ResultResponse>;

    // Subtitles actions
    searchSubtitles: (movieId: number, language: string) => Promise<OpenSubtitlesSearchResult>;
    addSubtitleFile: (movieId: number, file: File) => Promise<ResultResponse>;
    testSubtitle: (movieId: number, subtitleFileId: number) => Promise<ResultResponse>;
    saveSubtitleFile: (movieId: number, subtitleFileId: number, subtitleFileName: string) => Promise<ResultResponse>;

    // Source actions
    addTorrentFile: (movieId: number, file: File) => Promise<ResultResponse>;
    addDownloadLink: (movieId: number, link: string) => Promise<ResultResponse>;
    deleteSource: (movieId: number, sourceType: string, sourceValue: string) => Promise<ResultResponse>;

    // Activity actions
    makeLocalReview: (reviewInput: string, activityId?: number) => Promise<ResultResponse>;
    updateLocalReview: (reviewInput: string) => Promise<ResultResponse>;
    deleteLocalReview: (activityId: number) => Promise<ResultResponse>;
    deleteActivity: (activityId: number) => Promise<ResultResponse>;

    // Movie events
    movieClosed: (callback: (payload: PlaybackResult) => void) => UnsubscribeFunction;
  }

  interface Window {
    electron: ElectronApi;
  }
}

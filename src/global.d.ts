import type { ResultResponse, UsbDrive } from "./main/types/common";
import type { LetterboxdImportResult } from "./main/types/letterboxd";
import type { MovieDetails } from "./main/types/movies";
import type { OpenSubtitlesSearchResult } from "./main/types/open-subtitles";
import type { FormattedTMDBImage, TMDBEpisode, TMDBEpisodeGroupDetails, TMDBMultiResult, TMDBMovieResult, TMDBSeason, TMDBSeasonDetails, TMDBTvShowResult } from "./main/types/tmdb";
import type { AppConfig, Episode, MediaCounts } from "#types/common";
import type { Movie } from "#types/movies";
import type { Anime } from "#types/anime";
import type { AnimeDetails } from "./main/types/anime";
import type { Activity } from "#types/history";
import type { AnilistImportResult, AnilistMedia } from "./main/types/anilist";
import type { TvShow } from "#types/tv";
import type { TvShowDetails } from "./main/types/tv";
import type { IGDBGameResult } from "./main/types/igdb";
import type { SteamGridImage, SteamGridResult } from "./main/types/steamgrid";
import type { GameArchiveActionResult, GameArchiveEvent, GameArchiveResult, GameDetails, GameFile } from "./main/types/game";
import type { PlaybackResult } from "./main/types/playback";
import type { Review } from "./main/types/review";
import type { Game } from "#types/game";
import type { TrackingEvent, TrackingSession } from "./main/types/tracking";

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
    listUsbDrives: void;

    // Movie services
    getMovies: { update?: boolean };
    getMovieDetails: { movieId: number };
    getMovieLocalFiles: { movieId: number };
    searchMovies: { query: string };
    getMovieImages: { tmdbId: number; type: string };
    getTrendingMovies: void;

    // Anime services
    getAnimeList: { update?: boolean };
    getAnimeDetails: { animeId: number };
    getAnimeEpisodes: { animeId: number };
    getAnimeImages: { tmdbId: number; format: string; type: string };
    searchAnime: { query: string };
    searchMedia: { query: string };
    getLocalEpisodeFiles: { animeId: number; excludeAssigned?: boolean };
    getTrendingAnime: void;

    // TV Shows services
    getTvShows: { update?: boolean };
    getTvShowDetails: { tvShowId: number };
    getTvShowLEpisodes: { tvShowId: number };
    searchTvShows: { query: string };
    getTvShowImages: { tmdbId: number; type: string };
    getTvShowLocalFiles: { tvShowId: number };
    getTvShowSeasons: { tmdbId: number };
    getTvShowEpisodes: { tmdbId: number; seasonNumber: number };
    getTvShowEpisodeGroups: { tmdbId: number };
    getTvShowEpisodeGroup: { groupId: number };
    getTrendingTvShows: void;
    getFramePreview: { mediaId: number, type: string, seconds: number, episodeId?: number };

    // Game services
    getGames: { update?: boolean };
    getGameDetails: { gameId: number };
    searchGames: { query: string };
    getGameImages: { type: string, steamId?: number, steamGridId?: number };
    searchSteamGridGames: { query: string };
    getTrendingGames: void;
    getGameFiles: { gameId: number, relativePath?: string };
    listGameArchive: { gameId: number; archive: string; innerPath?: string; password?: string };
    getTrackingSessions: void;

    // Options services
    isLoggedInToLetterboxd: void;
    loginToLetterboxd: void;
    logoutFromLetterboxd: void;
    importDataFromLetterboxd: void;
    isLoggedInToAnilist: void;
    loginToAnilist: void;
    logoutFromAnilist: void;
    importDataFromAnilist: void;

    // Activity services
    getActivities: { page: number; pageSize: number, filters: string };

    // Subtitles services
    searchSubtitles: { mediaId: number; type: string; language: string };

    // Movie actions
    playMovie: { movieId: number; subtitleLanguage: string, audioLanguage: string, continuePlaying: boolean };
    changeMovie: { movieId: number; tmdbId: number };
    changeMovieImage: { movieId: number; imagePath: string; type: string };
    selectLocalMovieImage: { movieId: number; sourcePath: string; type: string };
    updateMovieFiles: { movieId: number; };
    addMovieManually: { folderPath?: string; tmdbId: number };
    addMovieFolder: { movieId: number; folderPath: string };
    removeMovieEntry: { movieId: number };
    makeReviewOnLetterboxd: { movieId: number };
    playMovieExtra: { extraId: number };
    changeMovieFile: { movieId: number; sourcePath: string };
    createMovieEpisodeGroup: { movieId: number; data: string };

    // Anime actions
    changeAnimeImage: { animeId: number; imagePath: string; type: string };
    selectLocalAnimeImage: { animeId: number; sourcePath: string; type: string };
    changeAnime: { animeId: number; kitsuId: number };
    updateAnimeFiles: { animeId: number };
    changeAnimeTMDBId: { animeId: number; tmdbId: number, title: string, type: string };
    playAnimeEpisode: { episodeId: number, audio: string, subtitle: string, continuePlaying: boolean };
    playTvShowEpisode: { episodeId: number, audio: string, subtitle: string, continuePlaying: boolean };
    markTvEpisodeWatched: { episodeId: number };
    updateTvShowFiles: { tvShowId: number };
    addTvShowEpisodeGroup: { tvShowId: number; tmdbGroupId: number };
    markAnimeEpisodeAsWatched: { episodeId: number, tracking: boolean };
    changeAnimeEpisodeSource: { animeId: number; data: string };
    removeAnimeEntry: { animeId: number };
    addAnimeManually: { anilistId: number; folderPath?: string };
    addAnimeFolder: { animeId: number; folderPath: string };
    createAnimeEpisodeGroup: { animeId: number; data: string };
    resetAnimeProgress: { animeId: number; episode: number; groupId?: number };
    dropAnime: { animeId: number; groupId?: number };

    // TV Shows actions
    addTvShowManually: { tmdbId: number; folderPath?: string };
    addTvShowFolder: { tvShowId: number; folderPath: string };
    changeTvShow: { tvShowId: number; tmdbId: number };
    changeTvShowImage: { tvShowId: number; imagePath: string; type: string };
    selectLocalTvShowImage: { tvShowId: number; sourcePath: string; type: string };
    removeTvShowEntry: { tvShowId: number };
    markTvShowEpisodeAsWatched: { episodeId: number, tracking: boolean };
    resetTvShowProgress: { tvShowId: number, season: number, episode: number };
    createTvShowEpisodeGroup: { tvShowId: number; data: string };
    saveThumbnail: { mediaId: number; type: string; seconds: number; episodeId?: number };
    selectLocalThumbnail: { mediaId: number; type: string; sourcePath: string; episodeId?: number };
    changeEpisodeFile: { episodeId: number; sourcePath: string; };
    deleteEpisodeFile: { episodeId: number; };
    deleteEpisode: { episodeId: number; };

    // Game actions
    changeGame: { gameId: number; igdbId: number };
    addGameFolder: { gameId: number; folderPath: string };
    removeGameEntry: { gameId: number };
    addGameManually: { igdbId: number; folderPath?: string };
    changeGameImage: { gameId: number; imagePath: string; type: string };
    selectLocalGameImage: { gameId: number; sourcePath: string; type: string };
    changeSteamGridId: { gameId: number; steamGridId: number };
    startCopyGameFile: { gameId: number; source: string; destination: string };
    extractGameArchive: { gameId: number; archive: string; password?: string; innerPath?: string };
    cancelExtraction: { jobId: string };
    cancelCopy: { jobId: string };
    setGameTarget: { gameId: number; file: GameFile };
    changeGameData: { gameId: number; values: string };
    launchGame: { gameId: number };

    // Subtitles actions
    calculateHash: { mediaId: number; type: string };
    addSubtitleFile: { mediaId: number; type: string; sourcePath: string };
    testSubtitle: { mediaId: number; type: string; subtitleFileId: number };
    saveSubtitleFile: { mediaId: number; type: string; subtitleFileId: number; subtitleFileName: string };

    // Source actions
    addTorrentFile: { mediaId: number; type: string; sourcePath: string };
    addDownloadLink: { mediaId: number; type: string; link: string };
    deleteSource: { mediaId: number; type: string; sourceType: string; sourceValue: string };
    backupSources: { mediaId: number; type: string };

    // Activity actions
    makeLocalReview: { reviewInput: string, activityId?: number, reviewForId?: number };
    updateLocalReview: { reviewInput: string };
    deleteLocalReview: { activityId: number };
    deleteActivity: { activityId: number };

    // Movie events
    movieClosed: {};
    movieExtraClosed: {};

    // Anime events
    animeEpisodeClosed: {};

    // TV Shows events
    tvShowEpisodeClosed: {};

    // Game events
    gameArchiveEvent: {}
    trackingEvent: {}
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
    listUsbDrives: UsbDrive[];

    // Movie services
    getMovies: Movie[];
    getMovieDetails: MovieDetails | undefined;
    getMovieLocalFiles: string[];
    searchMovies: TMDBMovieResult[];
    getMovieImages: FormattedTMDBImage[];
    getTrendingMovies: TMDBMovieResult[];

    // Anime services
    getAnimeList: Anime[];
    getAnimeDetails: AnimeDetails | undefined;
    getAnimeEpisodes: Episode[];
    getAnimeImages: FormattedTMDBImage[];
    searchMedia: TMDBMultiResult[];
    searchAnime: AnilistMedia[];
    getLocalEpisodeFiles: string[];
    getTrendingAnime: AnilistMedia[];

    // TV Shows services
    getTvShows: TvShow[];
    getTvShowDetails: TvShowDetails | undefined;
    getTvShowLEpisodes: Episode[];
    searchTvShows: TMDBTvShowResult[];
    getTvShowImages: FormattedTMDBImage[];
    getTvShowLocalFiles: string[];
    getTvShowSeasons: TMDBSeason[];
    getTvShowEpisodes: TMDBEpisode[];
    getTvShowEpisodeGroups: TMDBEpisodeGroup[];
    getTvShowEpisodeGroup: TMDBEpisodeGroupDetails;
    getFramePreview: string | null;
    getTrendingTvShows: TMDBTvShowResult[];

    // Game services
    getGames: Game[];
    getGameDetails: GameDetails | undefined;
    searchGames: IGDBGameResult[];
    getGameImages: SteamGridImage[];
    searchSteamGridGames: SteamGridResult[];
    getTrendingGames: IGDBGameResult[];
    getGameFiles: GameFile[];
    listGameArchive: GameArchiveResult;
    getTrackingSessions: TrackingSession[];

    // Options services
    isLoggedInToLetterboxd: string | null;
    loginToLetterboxd: string | null;
    logoutFromLetterboxd: void;
    importDataFromLetterboxd: LetterboxdImportResult;
    isLoggedInToAnilist: string | null;
    loginToAnilist: string | null;
    logoutFromAnilist: void;
    importDataFromAnilist: AnilistImportResult;

    // Activity services
    getActivities: Activity[];

    // Subtitle services
    searchSubtitles: OpenSubtitlesSearchResult;

    // Movie actions
    playMovie: ResultResponse;
    changeMovie: ResultResponse;
    changeMovieImage: ResultResponse;
    selectLocalMovieImage: ResultResponse;
    updateMovieFiles: ResultResponse;
    addMovieManually: ResultResponse;
    addMovieFolder: ResultResponse;
    removeMovieEntry: ResultResponse;
    makeReviewOnLetterboxd: ResultResponse;
    playMovieExtra: ResultResponse;
    changeMovieFile: ResultResponse;
    createMovieEpisodeGroup: ResultResponse;

    // Anime actions
    changeAnimeImage: ResultResponse;
    selectLocalAnimeImage: ResultResponse;
    changeAnime: ResultResponse;
    updateAnimeFiles: ResultResponse;
    changeAnimeTMDBId: ResultResponse;
    playAnimeEpisode: ResultResponse;
    playTvShowEpisode: ResultResponse;
    markTvEpisodeWatched: ResultResponse;
    updateTvShowFiles: ResultResponse;
    addTvShowEpisodeGroup: ResultResponse;
    markAnimeEpisodeAsWatched: ResultResponse;
    changeAnimeEpisodeSource: ResultResponse;
    removeAnimeEntry: ResultResponse;
    addAnimeManually: ResultResponse;
    addAnimeFolder: ResultResponse;
    createAnimeEpisodeGroup: ResultResponse;
    resetAnimeProgress: ResultResponse;
    dropAnime: ResultResponse;

    // TV Shows actions
    addTvShowManually: ResultResponse;
    addTvShowFolder: ResultResponse;
    changeTvShow: ResultResponse;
    changeTvShowImage: ResultResponse;
    selectLocalTvShowImage: ResultResponse;
    removeTvShowEntry: ResultResponse;
    markTvShowEpisodeAsWatched: ResultResponse;
    resetTvShowProgress: ResultResponse;
    createTvShowEpisodeGroup: ResultResponse;
    saveThumbnail: ResultResponse;
    selectLocalThumbnail: ResultResponse;
    changeEpisodeFile: ResultResponse;
    deleteEpisodeFile: ResultResponse;
    deleteEpisode: ResultResponse;

    // Game actions
    changeGame: ResultResponse;
    addGameFolder: ResultResponse;
    removeGameEntry: ResultResponse;
    addGameManually: ResultResponse;
    changeGameImage: ResultResponse;
    selectLocalGameImage: ResultResponse;
    changeSteamGridId: ResultResponse;
    startCopyGameFile: GameArchiveResult;
    extractGameArchive: GameArchiveResult;
    cancelExtraction: ResultResponse;
    cancelCopy: ResultResponse;
    setGameTarget: ResultResponse;
    changeGameData: ResultResponse;
    launchGame: ResultResponse;

    // Subtitles actions
    calculateHash: ResultResponse;
    addSubtitleFile: ResultResponse;
    testSubtitle: ResultResponse;
    saveSubtitleFile: ResultResponse;

    // Source actions
    addTorrentFile: ResultResponse;
    addDownloadLink: ResultResponse;
    deleteSource: ResultResponse;
    backupSources: ResultResponse;

    // Activity actions
    makeLocalReview: ResultResponse;
    updateLocalReview: ResultResponse;
    deleteLocalReview: ResultResponse;
    deleteActivity: ResultResponse;

    // Movie events
    movieClosed: PlaybackResult;
    movieExtraClosed: PlaybackResult;

    // Anime events
    animeEpisodeClosed: PlaybackResult;

    // TV Shows events
    tvShowEpisodeClosed: PlaybackResult;

    // Game events
    gameArchiveEvent: GameArchiveEvent;
    trackingEvent: TrackingEvent;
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
    listUsbDrives: () => Promise<UsbDrive[]>;

    // Movie services
    getMovieDetails: (movieId: number) => Promise<MovieDetails | undefined>;
    getMovieLocalFiles: (movieId: number) => Promise<string[]>;
    getMovies: (update?: boolean) => Promise<Movie[]>;
    getMovieImages: (tmdbId: number, type: string) => Promise<FormattedTMDBImage[]>;
    searchMovies: (query: string) => Promise<TMDBMovieResult[]>;
    getTrendingMovies: () => Promise<TMDBMovieResult[]>;

    // Anime services
    getAnimeList: (update?: boolean) => Promise<Anime[]>;
    getAnimeDetails: (animeId: number) => Promise<AnimeDetails | undefined>;
    getAnimeEpisodes: (animeId: number) => Promise<Episode[]>;
    getAnimeImages: (tmdbId: number, format: string, type: string) => Promise<FormattedTMDBImage[]>;
    searchAnime: (query: string) => Promise<AnilistMedia[]>;
    searchMedia: (query: string) => Promise<TMDBMultiResult[]>;
    getLocalEpisodeFiles: (animeId: number, excludeAssigned?: boolean) => Promise<string[]>;
    getTrendingAnime: () => Promise<AnilistMedia[]>;

    // TV Shows services
    getTvShows: (update?: boolean) => Promise<TvShow[]>;
    getTvShowDetails: (tvShowId: number) => Promise<TvShowDetails | undefined>;
    getTvShowLEpisodes: (tvShowId: number) => Promise<Episode[]>;
    getTvShowImages: (tmdbId: number, type: string) => Promise<FormattedTMDBImage[]>;
    getTvShowLocalFiles: (tvShowId: number) => Promise<string[]>;
    searchTvShows: (query: string) => Promise<TMDBTvShowResult[]>;
    getTvShowSeasons: (tmdbId: number) => Promise<TMDBSeason[]>;
    getTvShowEpisodes: (tmdbId: number, seasonNumber: number) => Promise<TMDBEpisode[]>;
    getTvShowEpisodeGroups: (tmdbId: number) => Promise<TMDBEpisodeGroup[]>;
    getTvShowEpisodeGroup: (groupId: number) => Promise<TMDBEpisodeGroupDetails>;
    getTrendingTvShows: () => Promise<TMDBTvShowResult[]>;
    getFramePreview: (mediaId: number, type: string, seconds: number, episodeId?: number) => Promise<string | null>;

    // Game services
    getGames: (update?: boolean) => Promise<Game[]>;
    getGameDetails: (gameId: number) => Promise<GameDetails | undefined>;
    searchGames: (query: string) => Promise<IGDBGameResult[]>;
    getGameImages: (type: string, steamId?: number, steamGridId?: number) => Promise<SteamGridImage[]>;
    searchSteamGridGames: (query: string) => Promise<SteamGridResult[]>;
    getTrendingGames: () => Promise<IGDBGameResult[]>;
    getGameFiles: (gameId: number, relativePath?: string) => Promise<GameFile[]>;
    listGameArchive: (gameId: number, archive: string, innerPath?: string, password?: string) => Promise<GameArchiveResult>;
    getTrackingSessions: () => Promise<TrackingSession[]>;

    // Options services
    isLoggedInToLetterboxd: () => Promise<string | null>;
    loginToLetterboxd: () => Promise<string | null>;
    logoutFromLetterboxd: () => Promise<void>;
    importDataFromLetterboxd: () => Promise<LetterboxdImportResult>;
    isLoggedInToAnilist: () => Promise<string | null>;
    loginToAnilist: () => Promise<string | null>;
    logoutFromAnilist: () => Promise<void>;
    importDataFromAnilist: () => Promise<AnilistImportResult>;

    // Activity services
    getActivities: (page: number, pageSize: number, filters: string) => Promise<Activity[]>;

    // Subtitles services
    searchSubtitles: (mediaId: number, type: string, language: string) => Promise<OpenSubtitlesSearchResult>;

    // Movie actions
    playMovie: (movieId: number, subtitleLanguage: string, audioLanguage: string, continuePlaying: boolean) => Promise<ResultResponse>;
    changeMovie: (movieId: number, tmdbId: number) => Promise<ResultResponse>;
    changeMovieImage: (movieId: number, imagePath: string, type: string) => Promise<ResultResponse>;
    selectLocalMovieImage: (movieId: number, image: File, type: string) => Promise<ResultResponse>;
    updateMovieFiles: (movieId: number) => Promise<ResultResponse>;
    addMovieManually: (tmdbId: number, folderPath?: string) => Promise<ResultResponse>;
    addMovieFolder: (movieId: number, folderPath: string) => Promise<ResultResponse>;
    removeMovieEntry: (movieId: number) => Promise<ResultResponse>;
    makeReviewOnLetterboxd: (movieId: number) => Promise<ResultResponse>;
    playMovieExtra: (extraId: number) => Promise<ResultResponse>;
    changeMovieFile: (movieId: number, file: File) => Promise<ResultResponse>;
    createMovieEpisodeGroup: (movieId: number, data: string) => Promise<ResultResponse>;

    // Anime actions
    changeAnimeImage: (animeId: number, imagePath: string, type: string) => Promise<ResultResponse>;
    selectLocalAnimeImage: (animeId: number, image: File, type: string) => Promise<ResultResponse>;
    changeAnime: (animeId: number, kitsuId: number) => Promise<ResultResponse>;
    updateAnimeFiles: (animeId: number) => Promise<ResultResponse>;
    changeAnimeTMDBId: (animeId: number, tmdbId: number, title: string, type: string) => Promise<ResultResponse>;
    playAnimeEpisode: (episodeId: number, audio: string, subtitle: string, continuePlaying: boolean) => Promise<ResultResponse>;
    markAnimeEpisodeAsWatched: (episodeId: number, tracking: boolean) => Promise<ResultResponse>;
    changeAnimeEpisodeSource: (animeId: number, data: string) => Promise<ResultResponse>;
    removeAnimeEntry: (animeId: number) => Promise<ResultResponse>;
    addAnimeManually: (anilistId: number, folderPath?: string) => Promise<ResultResponse>;
    addAnimeFolder: (animeId: number, folderPath: string) => Promise<ResultResponse>;
    createAnimeEpisodeGroup: (animeId: number, data: string) => Promise<ResultResponse>;
    resetAnimeProgress: (animeId: number, episode: number, groupId?: number) => Promise<ResultResponse>;
    dropAnime: (animeId: number, groupId?: number) => Promise<ResultResponse>;

    // TV Shows actions
    playTvShowEpisode: (episodeId: number, audio: string, subtitle: string, continuePlaying: boolean) => Promise<ResultResponse>;
    markTvEpisodeWatched: (episodeId: number) => Promise<ResultResponse>;
    updateTvShowFiles: (tvShowId: number) => Promise<ResultResponse>;
    addTvShowEpisodeGroup: (tvShowId: number, tmdbGroupId: number) => Promise<ResultResponse>;
    addTvShowManually: (tmdbId: number, folderPath?: string) => Promise<ResultResponse>;
    addTvShowFolder: (tvShowId: number, folderPath: string) => Promise<ResultResponse>;
    changeTvShow: (tvShowId: number, tmdbId: number) => Promise<ResultResponse>;
    changeTvShowImage: (tvShowId: number, imagePath: string, type: string) => Promise<ResultResponse>;
    selectLocalTvShowImage: (tvShowId: number, image: File, type: string) => Promise<ResultResponse>;
    removeTvShowEntry: (tvShowId: number) => Promise<ResultResponse>;
    markTvShowEpisodeAsWatched: (episodeId: number, tracking: boolean) => Promise<ResultResponse>;
    resetTvShowProgress: (tvShowId: number, season: number, episode: number) => Promise<ResultResponse>;
    createTvShowEpisodeGroup: (tvShowId: number, data: string) => Promise<ResultResponse>;
    saveThumbnail: (mediaId: number, type: string, seconds: number, episodeId?: number) => Promise<ResultResponse>;
    selectLocalThumbnail: (mediaId: number, type: string, image: File, episodeId?: number) => Promise<ResultResponse>;
    changeEpisodeFile: (episodeId: number, file: File) => Promise<ResultResponse>;
    deleteEpisodeFile: (episodeId: number) => Promise<ResultResponse>;
    deleteEpisode: (episodeId: number) => Promise<ResultResponse>;

    // Game actions
    changeGame: (gameId: number, igdbId: number) => Promise<ResultResponse>;
    addGameFolder: (gameId: number, folderPath: string) => Promise<ResultResponse>;
    removeGameEntry: (gameId: number) => Promise<ResultResponse>;
    addGameManually: (igdbId: number, folderPath?: string) => Promise<ResultResponse>;
    changeGameImage: (gameId: number, imagePath: string, type: string) => Promise<ResultResponse>;
    selectLocalGameImage: (gameId: number, image: File, type: string) => Promise<ResultResponse>;
    changeSteamGridId: (gameId: number, steamGridId: number) => Promise<ResultResponse>;
    startCopyGameFile: (gameId: number, source: string, destination: string) => Promise<GameArchiveResult>;
    extractGameArchive: (gameId: number, archive: string, password?: string, innerPath?: string) => Promise<GameArchiveResult>;
    cancelExtraction: (jobId: string) => Promise<ResultResponse>;
    cancelCopy: (jobId: string) => Promise<ResultResponse>;
    setGameTarget: (gameId: number, file: GameFile) => Promise<ResultResponse>;
    changeGameData: (gameId: number, values: string) => Promise<ResultResponse>;
    launchGame: (gameId: number) => Promise<ResultResponse>;

    // Subtitles actions
    calculateHash: (mediaId: number, type: string) => Promise<ResultResponse>;
    addSubtitleFile: (mediaId: number, type: string, file: File) => Promise<ResultResponse>;
    testSubtitle: (mediaId: number, type: string, subtitleFileId: number) => Promise<ResultResponse>;
    saveSubtitleFile: (mediaId: number, type: string, subtitleFileId: number, subtitleFileName: string) => Promise<ResultResponse>;

    // Source actions
    addTorrentFile: (mediaId: number, type: string, file: File) => Promise<ResultResponse>;
    addDownloadLink: (mediaId: number, type: string, link: string) => Promise<ResultResponse>;
    deleteSource: (mediaId: number, type: string, sourceType: string, sourceValue: string) => Promise<ResultResponse>;
    backupSources: (mediaId: number, type: string) => Promise<ResultResponse>;

    // Activity actions
    makeLocalReview: (reviewInput: string, activityId?: number, reviewForId?: number) => Promise<ResultResponse>;
    updateLocalReview: (reviewInput: string) => Promise<ResultResponse>;
    deleteLocalReview: (activityId: number) => Promise<ResultResponse>;
    deleteActivity: (activityId: number) => Promise<ResultResponse>;

    // Movie events
    movieClosed: (callback: (payload: PlaybackResult) => void) => UnsubscribeFunction;
    movieExtraClosed: (callback: (payload: PlaybackResult) => void) => UnsubscribeFunction;

    // Anime events
    animeEpisodeClosed: (callback: (payload: PlaybackResult) => void) => UnsubscribeFunction;

    // TV Shows events
    tvShowEpisodeClosed: (callback: (payload: PlaybackResult) => void) => UnsubscribeFunction;

    // Game events
    gameArchiveEvent: (callback: (payload: GameArchiveEvent) => void) => UnsubscribeFunction;
    trackingEvent: (callback: (payload: TrackingEvent) => void) => UnsubscribeFunction;
  }

  interface Window {
    electron: ElectronApi;
  }
}

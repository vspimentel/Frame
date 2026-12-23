import { contextBridge, ipcRenderer, webUtils } from "electron";
import { PlaybackResult } from "../main/types/common";
import { GameArchiveEvent, GameFile } from "../main/types/game";
import { TrackingEvent } from "../main/types/tracking";

contextBridge.exposeInMainWorld("electron", {
  // Window actions
  windowMinimize: () => ipcInvoke("windowMinimize"),
  windowToggleMaximize: () => ipcInvoke("windowToggleMaximize"),
  windowClose: () => ipcInvoke("windowClose"),
  windowIsMaximized: () => ipcInvoke("windowIsMaximized"),

  // General services
  getConfig: () => ipcInvoke("getConfig"),
  setConfig: (newConfig: string) => ipcInvoke("setConfig", { config: newConfig }),
  openLocalFile: (library: string, folder: string, filename: string, root?: string) => ipcInvoke("openLocalFile", { library, folder, filename, root }),
  openExternalLink: (url: string) => ipcInvoke("openExternalLink", { url }),
  openFolder: (library: string, folder: string, root?: string) => ipcInvoke("openFolder", { library, folder, root }),
  getFilePath: (file: File) => ipcInvoke("getFilePath", { sourcePath: webUtils.getPathForFile(file) }),
  selectDirectory: (validateFor?: string) => ipcInvoke("selectDirectory", { validateFor }),
  getMediaCounts: () => ipcInvoke("getMediaCounts"),
  listUsbDrives: () => ipcInvoke("listUsbDrives"),

  // Movie services
  getMovies: (update?: boolean) => ipcInvoke("getMovies", { update }),
  getMovieDetails: (movieId: number) => ipcInvoke("getMovieDetails", { movieId }),
  getMovieLocalFiles: (movieId: number) => ipcInvoke("getMovieLocalFiles", { movieId }),
  searchMovies: (query: string) => ipcInvoke("searchMovies", { query }),
  getMovieImages: (tmdbId: number, type: string) => ipcInvoke("getMovieImages", { tmdbId, type }),
  getTrendingMovies: () => ipcInvoke("getTrendingMovies"),

  // Anime services
  getAnimeList: (update?: boolean) => ipcInvoke("getAnimeList", { update }),
  getAnimeDetails: (animeId: number) => ipcInvoke("getAnimeDetails", { animeId }),
  getAnimeEpisodes: (animeId: number) => ipcInvoke("getAnimeEpisodes", { animeId }),
  getAnimeImages: (tmdbId: number, format: string, type: string) => ipcInvoke("getAnimeImages", { tmdbId, format, type }),
  searchAnime: (query: string) => ipcInvoke("searchAnime", { query }),
  searchMedia: (query: string) => ipcInvoke("searchMedia", { query }),
  getLocalEpisodeFiles: (animeId: number, excludeAssigned?: boolean) => ipcInvoke("getLocalEpisodeFiles", { animeId, excludeAssigned }),
  getTrendingAnime: () => ipcInvoke("getTrendingAnime"),

  // TV Shows services
  getTvShows: (update?: boolean) => ipcInvoke("getTvShows", { update }),
  getTvShowDetails: (tvShowId: number) => ipcInvoke("getTvShowDetails", { tvShowId }),
  getTvShowLEpisodes: (tvShowId: number) => ipcInvoke("getTvShowLEpisodes", { tvShowId }),
  searchTvShows: (query: string) => ipcInvoke("searchTvShows", { query }),
  getTvShowLocalFiles: (tvShowId: number) => ipcInvoke("getTvShowLocalFiles", { tvShowId }),
  getTvShowImages: (tmdbId: number, type: string) => ipcInvoke("getTvShowImages", { tmdbId, type }),
  getTvShowSeasons: (tmdbId: number) => ipcInvoke("getTvShowSeasons", { tmdbId }),
  getTvShowEpisodes: (tmdbId: number, seasonNumber: number) => ipcInvoke("getTvShowEpisodes", { tmdbId, seasonNumber }),
  getTvShowEpisodeGroups: (tmdbId: number) => ipcInvoke("getTvShowEpisodeGroups", { tmdbId }),
  getTvShowEpisodeGroup: (groupId: number) => ipcInvoke("getTvShowEpisodeGroup", { groupId }),
  getTrendingTvShows: () => ipcInvoke("getTrendingTvShows"),
  getFramePreview: (mediaId: number, type: string, seconds: number, episodeId?: number) => ipcInvoke("getFramePreview", { mediaId, type, seconds, episodeId }),

  // Game services
  getGames: (update?: boolean) => ipcInvoke("getGames", { update }),
  getGameDetails: (gameId: number) => ipcInvoke("getGameDetails", { gameId }),
  searchGames: (query: string) => ipcInvoke("searchGames", { query }),
  getGameImages: (type: string, steamId?: number, steamGridId?: number) => ipcInvoke("getGameImages", { type, steamId, steamGridId }),
  searchSteamGridGames: (query: string) => ipcInvoke("searchSteamGridGames", { query }),
  getTrendingGames: () => ipcInvoke("getTrendingGames"),
  getGameFiles: (gameId: number, relativePath?: string) => ipcInvoke("getGameFiles", { gameId, relativePath }),
  listGameArchive: (gameId: number, archive: string, innerPath?: string, password?: string) => ipcInvoke("listGameArchive", { gameId, archive, password, innerPath }),
  getTrackingSessions: () => ipcInvoke('getTrackingSessions'),

  // Options services
  isLoggedInToLetterboxd: () => ipcInvoke("isLoggedInToLetterboxd"),
  loginToLetterboxd: () => ipcInvoke("loginToLetterboxd"),
  logoutFromLetterboxd: () => ipcInvoke("logoutFromLetterboxd"),
  importDataFromLetterboxd: () => ipcInvoke("importDataFromLetterboxd"),
  isLoggedInToAnilist: () => ipcInvoke("isLoggedInToAnilist"),
  loginToAnilist: () => ipcInvoke("loginToAnilist"),
  logoutFromAnilist: () => ipcInvoke("logoutFromAnilist"),
  importDataFromAnilist: () => ipcInvoke("importDataFromAnilist"),

  // Subtitles services
  searchSubtitles: (mediaId: number, type: string, language: string) => ipcInvoke("searchSubtitles", { mediaId, type, language }),

  // Activity services
  getActivities: (page: number, pageSize: number, filters: string) => ipcInvoke("getActivities", { page, pageSize, filters }),

  // Movie actions
  playMovie: (movieId: number, subtitleLanguage: string, audioLanguage: string, continuePlaying: boolean) => ipcInvoke("playMovie", { movieId, subtitleLanguage, audioLanguage, continuePlaying }),
  changeMovie: (movieId: number, tmdbId: number) => ipcInvoke("changeMovie", { movieId, tmdbId }),
  changeMovieImage: (movieId: number, imagePath: string, type: string) => ipcInvoke("changeMovieImage", { movieId, imagePath, type }),
  selectLocalMovieImage: (movieId: number, image: File, type: string) => ipcInvoke("selectLocalMovieImage", { movieId, sourcePath: webUtils.getPathForFile(image), type }),
  updateMovieFiles: (movieId: number) => ipcInvoke("updateMovieFiles", { movieId }),
  addMovieManually: (tmdbId: number, folderPath?: string) => ipcInvoke("addMovieManually", { tmdbId, folderPath }),
  addMovieFolder: (movieId: number, folderPath: string) => ipcInvoke("addMovieFolder", { movieId, folderPath }),
  removeMovieEntry: (movieId: number) => ipcInvoke("removeMovieEntry", { movieId }),
  makeReviewOnLetterboxd: (movieId: number) => ipcInvoke("makeReviewOnLetterboxd", { movieId }),
  playMovieExtra: (extraId: number) => ipcInvoke("playMovieExtra", { extraId }),
  changeMovieFile: (movieId: number, file: File) => ipcInvoke("changeMovieFile", { movieId, sourcePath: webUtils.getPathForFile(file) }),
  createMovieEpisodeGroup: (movieId: number, data: string) => ipcInvoke("createMovieEpisodeGroup", { movieId, data }),

  // Anime actions
  changeAnimeImage: (animeId: number, imagePath: string, type: string) => ipcInvoke("changeAnimeImage", { animeId, imagePath, type }),
  selectLocalAnimeImage: (animeId: number, image: File, type: string) => ipcInvoke("selectLocalAnimeImage", { animeId, sourcePath: webUtils.getPathForFile(image), type }),
  changeAnime: (animeId: number, kitsuId: number) => ipcInvoke("changeAnime", { animeId, kitsuId }),
  updateAnimeFiles: (animeId: number) => ipcInvoke("updateAnimeFiles", { animeId }),
  changeAnimeTMDBId: (animeId: number, tmdbId: number, title: string, type: string) => ipcInvoke("changeAnimeTMDBId", { animeId, tmdbId, title, type }),
  playAnimeEpisode: (episodeId: number, audio: string, subtitle: string, continuePlaying: boolean) => ipcInvoke("playAnimeEpisode", { episodeId, audio, subtitle, continuePlaying }),
  markAnimeEpisodeAsWatched: (episodeId: number, tracking: boolean) => ipcInvoke("markAnimeEpisodeAsWatched", { episodeId, tracking }),
  changeAnimeEpisodeSource: (animeId: number, data: string) => ipcInvoke("changeAnimeEpisodeSource", { animeId, data }),
  removeAnimeEntry: (animeId: number) => ipcInvoke("removeAnimeEntry", { animeId }),
  addAnimeManually: (anilistId: number, folderPath?: string) => ipcInvoke("addAnimeManually", { anilistId, folderPath }),
  addAnimeFolder: (animeId: number, folderPath: string) => ipcInvoke("addAnimeFolder", { animeId, folderPath }),
  createAnimeEpisodeGroup: (animeId: number, data: string) => ipcInvoke("createAnimeEpisodeGroup", { animeId, data }),
  resetAnimeProgress: (animeId: number, episode: number, groupId?: number) => ipcInvoke("resetAnimeProgress", { animeId, episode, groupId }),
  dropAnime: (animeId: number, groupId?: number) => ipcInvoke("dropAnime", { animeId, groupId }),

  // TV Shows actions
  addTvShowManually: (tmdbId: number, folderPath?: string) => ipcInvoke("addTvShowManually", { tmdbId, folderPath }),
  addTvShowFolder: (tvShowId: number, folderPath: string) => ipcInvoke("addTvShowFolder", { tvShowId, folderPath }),
  changeTvShow: (tvShowId: number, tmdbId: number) => ipcInvoke("changeTvShow", { tvShowId, tmdbId }),
  changeTvShowImage: (tvShowId: number, imagePath: string, type: string) => ipcInvoke("changeTvShowImage", { tvShowId, imagePath, type }),
  selectLocalTvShowImage: (tvShowId: number, image: File, type: string) => ipcInvoke("selectLocalTvShowImage", { tvShowId, sourcePath: webUtils.getPathForFile(image), type }),
  removeTvShowEntry: (tvShowId: number) => ipcInvoke("removeTvShowEntry", { tvShowId }),
  markTvShowEpisodeAsWatched: (episodeId: number, tracking: boolean) => ipcInvoke("markTvShowEpisodeAsWatched", { episodeId, tracking }),
  resetTvShowProgress: (tvShowId: number, season: number, episode: number) => ipcInvoke("resetTvShowProgress", { tvShowId, season, episode }),
  createTvShowEpisodeGroup: (tvShowId: number, data: string) => ipcInvoke("createTvShowEpisodeGroup", { tvShowId, data }),
  playTvShowEpisode: (episodeId: number, audio: string, subtitle: string, continuePlaying: boolean) => ipcInvoke("playTvShowEpisode", { episodeId, audio, subtitle, continuePlaying }),
  markTvEpisodeWatched: (episodeId: number) => ipcInvoke("markTvEpisodeWatched", { episodeId }),
  updateTvShowFiles: (tvShowId: number) => ipcInvoke("updateTvShowFiles", { tvShowId }),
  addTvShowEpisodeGroup: (tvShowId: number, tmdbGroupId: number) => ipcInvoke("addTvShowEpisodeGroup", { tvShowId, tmdbGroupId }),
  saveThumbnail: (mediaId: number, type: string, seconds: number, episodeId?: number) => ipcInvoke("saveThumbnail", { mediaId, type, seconds, episodeId }),
  selectLocalThumbnail: (mediaId: number, type: string, image: File, episodeId?: number) => ipcInvoke("selectLocalThumbnail", { mediaId, type, sourcePath: webUtils.getPathForFile(image), episodeId }),
  changeEpisodeFile: (episodeId: number, file: File) => ipcInvoke("changeEpisodeFile", { episodeId, sourcePath: webUtils.getPathForFile(file) }),
  deleteEpisodeFile: (episodeId: number) => ipcInvoke("deleteEpisodeFile", { episodeId }),
  deleteEpisode: (episodeId: number) => ipcInvoke("deleteEpisode", { episodeId }),

  // Game actions
  changeGame: (gameId: number, igdbId: number) => ipcInvoke("changeGame", { gameId, igdbId }),
  addGameFolder: (gameId: number, folderPath: string) => ipcInvoke("addGameFolder", { gameId, folderPath }),
  removeGameEntry: (gameId: number) => ipcInvoke("removeGameEntry", { gameId }),
  addGameManually: (igdbId: number, folderPath?: string) => ipcInvoke("addGameManually", { igdbId, folderPath }),
  changeGameImage: (gameId: number, imagePath: string, type: string) => ipcInvoke("changeGameImage", { gameId, imagePath, type }),
  selectLocalGameImage: (gameId: number, image: File, type: string) => ipcInvoke("selectLocalGameImage", { gameId, sourcePath: webUtils.getPathForFile(image), type }),
  changeSteamGridId: (gameId: number, steamGridId: number) => ipcInvoke("changeSteamGridId", { gameId, steamGridId }),
  extractGameArchive: (gameId: number, archive: string, innerPath?: string, password?: string) => ipcInvoke("extractGameArchive", { gameId, archive, password, innerPath }),
  startCopyGameFile: (gameId: number, source: string, destination: string) => ipcInvoke("startCopyGameFile", { gameId, source, destination }),
  cancelExtraction: (jobId: string) => ipcInvoke("cancelExtraction", { jobId }),
  cancelCopy: (jobId: string) => ipcInvoke("cancelCopy", { jobId }),
  setGameTarget: (gameId: number, file: GameFile) => ipcInvoke("setGameTarget", { gameId, file }),
  changeGameData: (gameId: number, values: string) => ipcInvoke("changeGameData", { gameId, values }),
  launchGame: (gameId: number) => ipcInvoke("launchGame", { gameId }),

  // Subtitles actions
  calculateHash: (mediaId: number, type: string) => ipcInvoke("calculateHash", { mediaId, type }),
  addSubtitleFile: (mediaId: number, type: string, file: File) => ipcInvoke("addSubtitleFile", { mediaId, type, sourcePath: webUtils.getPathForFile(file) }),
  testSubtitle: (mediaId: number, type: string, subtitleFileId: number) => ipcInvoke("testSubtitle", { mediaId, type, subtitleFileId }),
  saveSubtitleFile: (mediaId: number, type: string, subtitleFileId: number, subtitleFileName: string) => ipcInvoke("saveSubtitleFile", { mediaId, type, subtitleFileId, subtitleFileName }),

  // Source actions
  addTorrentFile: (mediaId: number, type: string, file: File) => ipcInvoke("addTorrentFile", { mediaId, type, sourcePath: webUtils.getPathForFile(file) }),
  addDownloadLink: (mediaId: number, type: string, link: string) => ipcInvoke("addDownloadLink", { mediaId, type, link }),
  deleteSource: (mediaId: number, type: string, sourceType: string, sourceValue: string) => ipcInvoke("deleteSource", { mediaId, type, sourceType, sourceValue }),
  backupSources: (mediaId: number, type: string) => ipcInvoke("backupSources", { mediaId, type }),

  // Activity actions
  makeLocalReview: (reviewInput: string, activityId?: number, reviewForId?: number) => ipcInvoke("makeLocalReview", { reviewInput, activityId, reviewForId }),
  updateLocalReview: (reviewInput: string) => ipcInvoke("updateLocalReview", { reviewInput }),
  deleteLocalReview: (activityId: number) => ipcInvoke("deleteLocalReview", { activityId }),
  deleteActivity: (activityId: number) => ipcInvoke("deleteActivity", { activityId }),

  // Movie events
  movieClosed: (callback: (payload: PlaybackResult) => void) => ipcOn("movieClosed", (payload: PlaybackResult) => callback(payload)),
  movieExtraClosed: (callback: (payload: PlaybackResult) => void) => ipcOn("movieExtraClosed", (payload: PlaybackResult) => callback(payload)),

  // Anime events
  animeEpisodeClosed: (callback: (payload: PlaybackResult) => void) => ipcOn("animeEpisodeClosed", (payload: PlaybackResult) => callback(payload)),

  // TV Shows events
  tvShowEpisodeClosed: (callback: (payload: PlaybackResult) => void) => ipcOn("tvShowEpisodeClosed", (payload: PlaybackResult) => callback(payload)),

  // Game events
  gameArchiveEvent: (callback: (payload: GameArchiveEvent) => void) => ipcOn("gameArchiveEvent", (payload: GameArchiveEvent) => callback(payload)),
  trackingEvent: (callback: (payload: TrackingEvent) => void) => ipcOn('trackingEvent', (payload: TrackingEvent) => callback(payload)),
} satisfies Window["electron"]);

function ipcInvoke<Key extends keyof EventPayloadMapping>(
  key: Key,
  ...args: EventRequestMapping[Key] extends void
    ? []
    : [payload: EventRequestMapping[Key]]
): Promise<EventPayloadMapping[Key]> {
  return ipcRenderer.invoke(key, ...args);
}

function ipcOn<Key extends keyof EventPayloadMapping>(
  key: Key,
  callback: (payload: EventPayloadMapping[Key]) => void,
) {
  const cb = (_: Electron.IpcRendererEvent, payload: any) => callback(payload);
  ipcRenderer.on(key, cb);
  return () => ipcRenderer.off(key, cb);
}

function ipcSend<Key extends keyof EventPayloadMapping>(
  key: Key,
  payload: EventPayloadMapping[Key],
) {
  ipcRenderer.send(key, payload);
}

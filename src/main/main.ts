import './setup'
import path from "path";
import { app, protocol, net, BrowserWindow } from "electron";
import { ipcMainHandle, ipcWebContentsSend } from "./utils/electron";
import { getMovieDetails, getMovieImages, getMovieLocalFiles, getMovies } from "./services/movies/movies-service";
import { pathToFileURL } from "url";
import { initializeDatabase } from "./database";
import { isDev } from './utils/common';
import { getTrendingMovies, searchMovies } from './services/movies/tmdb-movie-service';
import { addMovieFolder, addMovieManually, changeMovie, changeMovieFile, changeMovieImage, createMovieEpisodeGroup, playMovie, playMovieExtra, removeMovieEntry, selectLocalMovieImage, updateMovieFiles } from './actions/movie';
import { importDataFromLetterboxd, isLoggedInToLetterboxd, loginToLetterboxd, logoutFromLetterboxd, makeReviewOnLetterboxd } from './services/movies/letterboxd-service';
import { getConfig, setConfig } from './services/config-service';
import { addSubtitleFile, calculateHash, saveSubtitleFile, testSubtitle } from './actions/subtitles';
import { addDownloadLink, addTorrentFile, backupSources, deleteSource } from './actions/sources';
import { listUsbDrives, openExternalLink, openFolder, openLocalFile, selectDirectory } from './actions/general';
import { getActivities } from './services/history-service';
import { deleteActivity, deleteLocalReview, makeLocalReview, updateLocalReview } from './actions/history';
import { getMediaCounts } from './services/general-service';
import { getAnimeDetails, getAnimeEpisodes, getAnimeImages, getAnimeList, getLocalEpisodeFiles } from './services/anime/anime-service';
import { addAnimeFolder, addAnimeManually, changeAnime, changeAnimeEpisodeSource, changeAnimeImage, changeAnimeTMDBId, createAnimeEpisodeGroup, dropAnime, markAnimeEpisodeWatched, playAnimeEpisode, removeAnimeEntry, resetAnimeProgress, selectLocalAnimeImage, updateAnimeFiles } from './actions/anime';
import { getTrendingTvShows, searchTvShows } from './services/tv/tmdb-tv-service';
import { getTrendingAnime, searchAnime } from './services/anime/anilist-service';
import { loadMapping } from './services/anime/mapping-service';
import { importDataFromAnilist, isLoggedInToAnilist, loginToAnilist, logoutFromAnilist } from './services/anime/anilist-auth-service';
import { getTvShowDetails, getTvShowEpisodeGroup, getTvShowEpisodeGroups, getTvShowEpisodes, getTvShowImages, getTvShowLEpisodes, getTvShowLocalFiles, getTvShows, getTvShowSeasons } from './services/tv/tv-service';
import { searchMedia } from './services/anime/tmdb-multi-service';
import { getFramePreview } from './services/metadata-service';
import { addTvShowFolder, addTvShowManually, changeEpisodeFile, changeTvShow, changeTvShowImage, createTvShowEpisodeGroup, deleteEpisode, deleteEpisodeFile, markTvShowEpisodeWatched, playTvShowEpisode, removeTvShowEntry, resetTvShowProgress, saveThumbnail, selectLocalThumbnail, selectLocalTvShowImage, updateTvShowFiles } from './actions/tv';
import { searchSubtitles } from './services/open-subtitles-service';
import { getGameDetails, getGameFiles, getGames } from './services/games/game-service';
import { cancelExtraction, extractGameArchive, listGameArchive, stopAllExtractions } from './services/games/archive-service';
import { getTrendingGames, searchGames } from './services/games/igdb-service';
import { addGameFolder, addGameManually, cancelCopy, changeGame, changeGameData, changeGameImage, changeGameSteamGridId, launchGame, removeGameEntry, selectLocalGameImage, setGameTarget, startCopyGameFile, stopAllCopies } from './actions/game';
import { getGamesImages, searchSteamGridGames } from './services/games/steamgrid-service';
import { GameArchiveEvent } from './types/game';
import { TrackingService } from './types/tracking';
import { startTracking } from './services/games/tracking-service';

let tracking: TrackingService | null = null;


async function createWindow() {
  const win = new BrowserWindow({
    frame: false,
    minWidth: 900,
    minHeight: 600,
    webPreferences: {
      preload: path.join(__dirname, "../preload/preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  win.maximize();

  if (isDev()) {
    try {
      await win.loadURL("http://localhost:5173");
    } catch (error) {
      if (!(error instanceof Error && "code" in error && error.code === "ERR_ABORTED")) {
        throw error;
      }
    }
    win.webContents.openDevTools();
  } else {
    await win.loadFile(path.join(__dirname, "../../dist-renderer/index.html"));
  }

  const sendArchiveEvent = (data: GameArchiveEvent) => { ipcWebContentsSend("gameArchiveEvent", win.webContents, data) };

  // Window controls
  ipcMainHandle("windowMinimize", () => {
    win.minimize();
    return true;
  });

  ipcMainHandle("windowToggleMaximize", () => {
    if (win.isMaximized()) win.unmaximize();
    else win.maximize();
    return win.isMaximized();
  });

  ipcMainHandle("windowClose", () => {
    win.close();
    return true;
  });

  ipcMainHandle("windowIsMaximized", () => win.isMaximized());

  // General services
  ipcMainHandle("openLocalFile", async (args) => await openLocalFile(args.library, args.folder, args.filename, args.root));
  ipcMainHandle("openExternalLink", async (args) => await openExternalLink(args.url))
  ipcMainHandle("openFolder", async (args) => await openFolder(args.library, args.folder, args.root));
  ipcMainHandle("getFilePath", async (args) => path.resolve(args.sourcePath));
  ipcMainHandle("selectDirectory", async (args) => await selectDirectory(win, args.validateFor));
  ipcMainHandle("getMediaCounts", async () => await getMediaCounts());
  ipcMainHandle("listUsbDrives", async () => await listUsbDrives());

  // Movie services
  ipcMainHandle("getMovies", async (args) => await getMovies(args.update));
  ipcMainHandle("getMovieDetails", async (args) => await getMovieDetails(args.movieId));
  ipcMainHandle("getMovieLocalFiles", async (args) => await getMovieLocalFiles(args.movieId));
  ipcMainHandle("searchMovies", async (args) => await searchMovies(args.query));
  ipcMainHandle("getMovieImages", async (args) => await getMovieImages(args.tmdbId, args.type));
  ipcMainHandle("getTrendingMovies", async () => await getTrendingMovies());

  // Anime services
  ipcMainHandle("getAnimeList", async (args) => await getAnimeList(args.update));
  ipcMainHandle("getAnimeDetails", async (args) => await getAnimeDetails(args.animeId));
  ipcMainHandle("getAnimeEpisodes", async (args) => await getAnimeEpisodes(args.animeId));
  ipcMainHandle("getAnimeImages", async (args) => await getAnimeImages(args.tmdbId, args.format, args.type));
  ipcMainHandle("searchAnime", async (args) => await searchAnime(args.query));
  ipcMainHandle("searchMedia", async (args) => await searchMedia(args.query));
  ipcMainHandle("getLocalEpisodeFiles", async (args) => await getLocalEpisodeFiles(args.animeId, args.excludeAssigned));
  ipcMainHandle("getTrendingAnime", async () => await getTrendingAnime());

  // TV Shows services
  ipcMainHandle("getTvShows", async (args) => await getTvShows(args.update));
  ipcMainHandle("getTvShowDetails", async (args) => await getTvShowDetails(args.tvShowId));
  ipcMainHandle("getTvShowLEpisodes", async (args) => await getTvShowLEpisodes(args.tvShowId));
  ipcMainHandle("searchTvShows", async (args) => await searchTvShows(args.query));
  ipcMainHandle("getTvShowLocalFiles", async (args) => await getTvShowLocalFiles(args.tvShowId));
  ipcMainHandle("getTvShowImages", async (args) => await getTvShowImages(args.tmdbId, args.type));
  ipcMainHandle("getTvShowSeasons", async (args) => await getTvShowSeasons(args.tmdbId));
  ipcMainHandle("getTvShowEpisodes", async (args) => await getTvShowEpisodes(args.tmdbId, args.seasonNumber));
  ipcMainHandle("getTvShowEpisodeGroups", async (args) => await getTvShowEpisodeGroups(args.tmdbId));
  ipcMainHandle("getTvShowEpisodeGroup", async (args) => await getTvShowEpisodeGroup(args.groupId));
  ipcMainHandle("getTrendingTvShows", async () => await getTrendingTvShows());
  ipcMainHandle("getFramePreview", async (args) => await getFramePreview(args.mediaId, args.type, args.seconds, args.episodeId));

  // Game services
  ipcMainHandle("getGames", async (args) => await getGames(args.update));
  ipcMainHandle("getGameDetails", async (args) => await getGameDetails(args.gameId));
  ipcMainHandle("searchGames", async (args) => await searchGames(args.query));
  ipcMainHandle("getGameImages", async (args) => await getGamesImages(args.type, args.steamId, args.steamGridId));
  ipcMainHandle("searchSteamGridGames", async (args) => await searchSteamGridGames(args.query));
  ipcMainHandle("getTrendingGames", async () => await getTrendingGames());
  ipcMainHandle("getGameFiles", async (args) => await getGameFiles(args.gameId, args.relativePath));
  ipcMainHandle("listGameArchive", async (args) => await listGameArchive(args.gameId, args.archive, args.password, args.innerPath));
  ipcMainHandle('getTrackingSessions', () => tracking?.getSessions() ?? []);

  // Subtitles services
  ipcMainHandle("searchSubtitles", async (args) => await searchSubtitles(args.mediaId, args.type, args.language));

  // Options services
  ipcMainHandle("getConfig", async () => getConfig());
  ipcMainHandle("setConfig", async (args) => setConfig(args.config));
  ipcMainHandle("isLoggedInToLetterboxd", async () => await isLoggedInToLetterboxd());
  ipcMainHandle("loginToLetterboxd", async () => await loginToLetterboxd(win));
  ipcMainHandle("logoutFromLetterboxd", async () => await logoutFromLetterboxd());
  ipcMainHandle("importDataFromLetterboxd", async () => await importDataFromLetterboxd(win));
  ipcMainHandle("isLoggedInToAnilist", async () => await isLoggedInToAnilist());
  ipcMainHandle("loginToAnilist", async () => await loginToAnilist(win));
  ipcMainHandle("logoutFromAnilist", async () => await logoutFromAnilist());
  ipcMainHandle("importDataFromAnilist", async () => await importDataFromAnilist());

  // Activity services
  ipcMainHandle("getActivities", async (args) => await getActivities(args.page, args.pageSize, args.filters))

  // Movie actions
  ipcMainHandle("playMovie", async (args) => await playMovie(win, args.movieId, args.subtitleLanguage, args.audioLanguage, args.continuePlaying));
  ipcMainHandle("changeMovie", async (args) => await changeMovie(args.movieId, args.tmdbId));
  ipcMainHandle("changeMovieImage", async (args) => await changeMovieImage(args.movieId, args.imagePath, args.type));
  ipcMainHandle("selectLocalMovieImage", async (args) => await selectLocalMovieImage(args.movieId, args.sourcePath, args.type));
  ipcMainHandle("updateMovieFiles", async (args) => await updateMovieFiles(args.movieId));
  ipcMainHandle("addMovieManually", async (args) => await addMovieManually(args.tmdbId, args.folderPath));
  ipcMainHandle("addMovieFolder", async (args) => await addMovieFolder(args.movieId, args.folderPath));
  ipcMainHandle("removeMovieEntry", async (args) => await removeMovieEntry(args.movieId));
  ipcMainHandle("makeReviewOnLetterboxd", async (args) => await makeReviewOnLetterboxd(win, args.movieId));
  ipcMainHandle("playMovieExtra", async (args) => await playMovieExtra(win, args.extraId));
  ipcMainHandle("changeMovieFile", async (args) => await changeMovieFile(args.movieId, args.sourcePath));
  ipcMainHandle("createMovieEpisodeGroup", async (args) => await createMovieEpisodeGroup(args.movieId, args.data));

  // Anime actions
  ipcMainHandle("playAnimeEpisode", async (args) => playAnimeEpisode(win, args.episodeId, args.audio, args.subtitle, args.continuePlaying));
  ipcMainHandle("changeAnime", async (args) => await changeAnime(args.animeId, args.kitsuId));
  ipcMainHandle("updateAnimeFiles", async (args) => await updateAnimeFiles(args.animeId));
  ipcMainHandle("changeAnimeImage", async (args) => await changeAnimeImage(args.animeId, args.imagePath, args.type));
  ipcMainHandle("selectLocalAnimeImage", async (args) => await selectLocalAnimeImage(args.animeId, args.sourcePath, args.type));
  ipcMainHandle("changeAnimeTMDBId", async (args) => await changeAnimeTMDBId(args.animeId, args.tmdbId, args.title, args.type));
  ipcMainHandle("markAnimeEpisodeAsWatched", async (args) => await markAnimeEpisodeWatched(args.episodeId, args.tracking));
  ipcMainHandle("changeAnimeEpisodeSource", async (args) => await changeAnimeEpisodeSource(args.animeId, args.data));
  ipcMainHandle("removeAnimeEntry", async (args) => await removeAnimeEntry(args.animeId));
  ipcMainHandle("addAnimeManually", async (args) => await addAnimeManually(args.anilistId, args.folderPath));
  ipcMainHandle("addAnimeFolder", async (args) => await addAnimeFolder(args.animeId, args.folderPath));
  ipcMainHandle("createAnimeEpisodeGroup", async (args) => await createAnimeEpisodeGroup(args.animeId, args.data));
  ipcMainHandle("resetAnimeProgress", async (args) => await resetAnimeProgress(args.animeId, args.episode, args.groupId));
  ipcMainHandle("dropAnime", async (args) => await dropAnime(args.animeId, args.groupId));

  // TV Shows actions
  ipcMainHandle("addTvShowManually", async (args) => await addTvShowManually(args.tmdbId, args.folderPath));
  ipcMainHandle("addTvShowFolder", async (args) => await addTvShowFolder(args.tvShowId, args.folderPath));
  ipcMainHandle("updateTvShowFiles", async (args) => await updateTvShowFiles(args.tvShowId));
  ipcMainHandle("changeTvShow", async (args) => await changeTvShow(args.tvShowId, args.tmdbId));
  ipcMainHandle("changeTvShowImage", async (args) => await changeTvShowImage(args.tvShowId, args.imagePath, args.type));
  ipcMainHandle("selectLocalTvShowImage", async (args) => await selectLocalTvShowImage(args.tvShowId, args.sourcePath, args.type));
  ipcMainHandle("removeTvShowEntry", async (args) => await removeTvShowEntry(args.tvShowId));
  ipcMainHandle("createTvShowEpisodeGroup", async (args) => await createTvShowEpisodeGroup(args.tvShowId, args.data));
  ipcMainHandle("markTvShowEpisodeAsWatched", async (args) => await markTvShowEpisodeWatched(args.episodeId, args.tracking));
  ipcMainHandle("resetTvShowProgress", async (args) => await resetTvShowProgress(args.tvShowId, args.season, args.episode));
  ipcMainHandle("playTvShowEpisode", async (args) => await playTvShowEpisode(win, args.episodeId, args.subtitle, args.audio, args.continuePlaying));
  ipcMainHandle("saveThumbnail", async (args) => await saveThumbnail(args.mediaId, args.type, args.seconds, args.episodeId));
  ipcMainHandle("selectLocalThumbnail", async (args) => await selectLocalThumbnail(args.mediaId, args.type, args.sourcePath, args.episodeId));
  ipcMainHandle("changeEpisodeFile", async (args) => await changeEpisodeFile(args.episodeId, args.sourcePath));
  ipcMainHandle("deleteEpisodeFile", async (args) => await deleteEpisodeFile(args.episodeId));
  ipcMainHandle("deleteEpisode", async (args) => await deleteEpisode(args.episodeId));

  // Game actions
  ipcMainHandle("changeGame", async (args) => await changeGame(args.gameId, args.igdbId));
  ipcMainHandle("addGameFolder", async (args) => await addGameFolder(args.gameId, args.folderPath));
  ipcMainHandle("removeGameEntry", async (args) => await removeGameEntry(args.gameId));
  ipcMainHandle("addGameManually", async (args) => await addGameManually(args.igdbId, args.folderPath));
  ipcMainHandle("changeGameImage", async (args) => await changeGameImage(args.gameId, args.imagePath, args.type));
  ipcMainHandle("selectLocalGameImage", async (args) => await selectLocalGameImage(args.gameId, args.sourcePath, args.type));
  ipcMainHandle("changeSteamGridId", async (args) => await changeGameSteamGridId(args.gameId, args.steamGridId));
  ipcMainHandle("startCopyGameFile", async (args) => await startCopyGameFile(args.gameId, args.source, args.destination, sendArchiveEvent));
  ipcMainHandle("extractGameArchive", async (args) => await extractGameArchive(args.gameId, args.archive, args.password, args.innerPath, sendArchiveEvent));
  ipcMainHandle("cancelExtraction", async (args) => await cancelExtraction(args.jobId));
  ipcMainHandle("cancelCopy", async (args) => await cancelCopy(args.jobId));
  ipcMainHandle("setGameTarget", async (args) => await setGameTarget(args.gameId, args.file));
  ipcMainHandle("changeGameData", async (args) => await changeGameData(args.gameId, args.values));
  ipcMainHandle("launchGame", async (args) => await launchGame(args.gameId));

  // Subtitles actions
  ipcMainHandle("calculateHash", async (args) => await calculateHash(args.mediaId, args.type));
  ipcMainHandle("addSubtitleFile", async (args) => await addSubtitleFile(args.mediaId, args.type, args.sourcePath));
  ipcMainHandle("testSubtitle", async (args) => await testSubtitle(args.mediaId, args.type, args.subtitleFileId));
  ipcMainHandle("saveSubtitleFile", async (args) => await saveSubtitleFile(args.mediaId, args.type, args.subtitleFileId));

  // Source actions
  ipcMainHandle("addTorrentFile", async (args) => await addTorrentFile(args.mediaId, args.type, args.sourcePath));
  ipcMainHandle("addDownloadLink", async (args) => await addDownloadLink(args.mediaId, args.type, args.link));
  ipcMainHandle("deleteSource", async (args) => await deleteSource(args.mediaId, args.type, args.sourceType, args.sourceValue));
  ipcMainHandle("backupSources", async (args) => await backupSources(args.mediaId, args.type));

  // Activity actions
  ipcMainHandle("makeLocalReview", async (args) => await makeLocalReview(args.reviewInput, args.activityId, args.reviewForId));
  ipcMainHandle("updateLocalReview", async (args) => await updateLocalReview(args.reviewInput));
  ipcMainHandle("deleteLocalReview", async (args) => await deleteLocalReview(args.activityId));
  ipcMainHandle("deleteActivity", async (args) => await deleteActivity(args.activityId));
}

protocol.registerSchemesAsPrivileged([
  {
    scheme: "cache",
    privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true },
  },
]);

app.whenReady().then(async () => {
  const cacheDir = path.join(app.getPath("userData"), "Cache");
  protocol.handle("cache", (request) => {
    const url = new URL(request.url);
    const fileName = decodeURIComponent(url.pathname).replace(/^\/+/, "");
    const filePath = path.join(cacheDir, fileName);

    if (!filePath.startsWith(cacheDir + path.sep)) {
      return new Response("Forbidden", { status: 403 });
    }
    return net.fetch(pathToFileURL(filePath).toString());
  });

  try {
    initializeDatabase();
  } catch (error) {
    console.error("Failed to initialize database:", error);
    app.quit();
    return;
  }

  await loadMapping().catch((err) => {
    console.error("Failed to load anime mapping:", err);
  });

  tracking = startTracking({
    stateFile: path.join(app.getPath('userData'), 'tracking-sessions.json'),
    emit: (event) => { for (const win of BrowserWindow.getAllWindows()) ipcWebContentsSend('trackingEvent', win.webContents, event); },
  });


  await createWindow();
}).catch((err) => {
  console.error("Failed to create window:", err);
  app.quit();
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

app.on("before-quit", () => {
  tracking?.stop();
  stopAllExtractions();
  stopAllCopies();
});

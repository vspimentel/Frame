import './setup'
import path from "path";
import { app, protocol, net, BrowserWindow } from "electron";
import { ipcMainHandle } from "./utils/electron";
import { getMovieDetails, getMovieImages, getMovies } from "./services/movies/movies-service";
import { pathToFileURL } from "url";
import { initializeDatabase } from "./database";
import { isDev } from './utils/common';
import { getTrendingMovies, searchMovies } from './services/movies/tmdb-movie-service';
import { addFolder, addMovieManually, calculateMovieHash, changeMovie, changeMovieImage, playMovie, removeMovieEntry, selectLocalMovieImage, updateMovieFiles } from './actions/movie';
import { importDataFromLetterboxd, isLoggedInToLetterboxd, loginToLetterboxd, logoutFromLetterboxd, makeReviewOnLetterboxd } from './services/movies/letterboxd-service';
import { searchSubtitles } from './services/movies/open-subtitles-service';
import { getConfig, setConfig } from './services/config-service';
import { addSubtitleFile, saveSubtitleFile, testSubtitle } from './actions/subtitles';
import { addDownloadLink, addTorrentFile, deleteSource } from './actions/sources';
import { openExternalLink, openFolder, openLocalFile, selectDirectory } from './actions/general';
import { getActivities } from './services/history-service';
import { deleteActivity, deleteLocalReview, makeLocalReview, updateLocalReview } from './actions/history';
import { getMediaCounts } from './services/general-service';
import { getAnimeDetails, getAnimeImages, getAnimeList } from './services/anime/anime-service';
import { changeAnime, changeAnimeImage, changeAnimeTMDBId, selectLocalAnimeImage } from './actions/anime';
import { searchAnime } from './services/anime/kitsu-service';
import { searchTvShows } from './services/tv/tmdb-tv-service';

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
    await win.loadURL("http://localhost:5173");
    win.webContents.openDevTools();
  } else {
    await win.loadFile(path.join(__dirname, "../../dist-renderer/index.html"));
  }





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

  ipcMainHandle("windowIsMaximized", () => {
    return win.isMaximized();
  });





  // General services
  ipcMainHandle("openLocalFile", async (args) => {
    return await openLocalFile(args.library, args.folder, args.filename, args.root);
  });

  ipcMainHandle("openExternalLink", async (args) => {
    return await openExternalLink(args.url);
  });

  ipcMainHandle("openFolder", async (args) => {
    return await openFolder(args.library, args.folder, args.root);
  });

  ipcMainHandle("getFilePath", async (args) => {
    return path.resolve(args.sourcePath);
  });

  ipcMainHandle("selectDirectory", async (args) => {
    return await selectDirectory(win, args.validateFor);
  });

  ipcMainHandle("getMediaCounts", async () => {
    return await getMediaCounts();
  });





  // Movie services
  ipcMainHandle("getMovies", async (args) => {
    return await getMovies(args.update);
  });

  ipcMainHandle("getMovieDetails", async (args) => {
    return await getMovieDetails(args.id);
  });

  ipcMainHandle("searchMovies", async (args) => {
    return await searchMovies(args.query);
  });

  ipcMainHandle("getMovieImages", async (args) => {
    return await getMovieImages(args.tmbdId, args.type);
  });

  ipcMainHandle("getTrendingMovies", async () => {
    return await getTrendingMovies();
  });





  // Anime services
  ipcMainHandle("getAnimeList", async () => {
    return await getAnimeList();
  });

  ipcMainHandle("getAnimeDetails", async (args) => {
    return await getAnimeDetails(args.id);
  });

  ipcMainHandle("getAnimeImages", async (args) => {
    return await getAnimeImages(args.tmbdId, args.format, args.type);
  });

  ipcMainHandle("searchAnime", async (args) => {
    return await searchAnime(args.query);
  });




  // TV Shows services
  ipcMainHandle("searchTvShows", async (args) => {
    return await searchTvShows(args.query);
  });




  // Subtitles services
  ipcMainHandle("searchSubtitles", async (args) => {
    return await searchSubtitles(args.movieId, args.language);
  });





  // Options services
  ipcMainHandle("getConfig", async () => {
    return getConfig();
  });

  ipcMainHandle("setConfig", async (args) => {
    return setConfig(args.config);
  });

  ipcMainHandle("isLoggedInToLetterboxd", async () => {
    return await isLoggedInToLetterboxd();
  });

  ipcMainHandle("loginToLetterboxd", async () => {
    return await loginToLetterboxd(win);
  });

  ipcMainHandle("logoutFromLetterboxd", async () => {
    return await logoutFromLetterboxd();
  });

  ipcMainHandle("importDataFromLetterboxd", async () => {
    return await importDataFromLetterboxd(win);
  });

  ipcMainHandle("makeReviewOnLetterboxd", async (args) => {
    return await makeReviewOnLetterboxd(win, args.movieId);
  });





  // Activity services
  ipcMainHandle("getActivities", async (args) => {
    return await getActivities(args.page, args.pageSize, args.filters);
  })





  // Movie actions
  ipcMainHandle("playMovie", async (args) => {
    return await playMovie(win, args.movieId, args.subtitleLanguage, args.audioLanguage, args.continuePlaying);
  });

  ipcMainHandle("changeMovie", async (args) => {
    return await changeMovie(args.movieId, args.tmbdId);
  });

  ipcMainHandle("changeMovieImage", async (args) => {
    return await changeMovieImage(args.movieId, args.imagePath, args.type);
  });

  ipcMainHandle("selectLocalMovieImage", async (args) => {
    return await selectLocalMovieImage(args.movieId, args.sourcePath, args.type);
  });

  ipcMainHandle("updateMovieFiles", async (args) => {
    return await updateMovieFiles(args.movieId);
  });

  ipcMainHandle("calculateMovieHash", async (args) => {
    return await calculateMovieHash(args.movieId);
  });

  ipcMainHandle("addMovieManually", async (args) => {
    return await addMovieManually(args.tmdbId, args.folderPath);
  });

  ipcMainHandle("addFolder", async (args) => {
    return await addFolder(args.movieId, args.folderPath);
  });

  ipcMainHandle("removeMovieEntry", async (args) => {
    return await removeMovieEntry(args.movieId);
  });





  // Anime actions
  ipcMainHandle("changeAnimeImage", async (args) => {
    return await changeAnimeImage(args.animeId, args.imagePath, args.type);
  });

  ipcMainHandle("selectLocalAnimeImage", async (args) => {
    return await selectLocalAnimeImage(args.animeId, args.sourcePath, args.type);
  });

  ipcMainHandle("changeAnime", async (args) => {
    return await changeAnime(args.animeId, args.kitsuId);
  });

  ipcMainHandle("changeAnimeTMDBId", async (args) => {
    return await changeAnimeTMDBId(args.animeId, args.tmdbId, args.title);
  });





  // Subtitles actions
  ipcMainHandle("addSubtitleFile", async (args) => {
    return await addSubtitleFile(args.movieId, args.sourcePath);
  });

  ipcMainHandle("testSubtitle", async (args) => {
    return await testSubtitle(args.movieId, args.subtitleFileId);
  });

  ipcMainHandle("saveSubtitleFile", async (args) => {
    return await saveSubtitleFile(args.movieId, args.subtitleFileId, args.subtitleFileName);
  });





  // Source actions
  ipcMainHandle("addTorrentFile", async (args) => {
    return await addTorrentFile(args.movieId, args.sourcePath);
  });

  ipcMainHandle("addDownloadLink", async (args) => {
    return await addDownloadLink(args.movieId, args.link);
  });

  ipcMainHandle("deleteSource", async (args) => {
    return await deleteSource(args.movieId, args.sourceType, args.sourceValue);
  });





  // Activity actions
  ipcMainHandle("makeLocalReview", async (args) => {
    return await makeLocalReview(args.reviewInput, args.activityId);
  });

  ipcMainHandle("updateLocalReview", async (args) => {
    return await updateLocalReview(args.reviewInput);
  });

  ipcMainHandle("deleteLocalReview", async (args) => {
    return await deleteLocalReview(args.activityId);
  });

  ipcMainHandle("deleteActivity", async (args) => {
    return await deleteActivity(args.activityId);
  });
}

// Register the "cache" protocol to handle requests for cached images
protocol.registerSchemesAsPrivileged([
  {
    scheme: "cache",
    privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true },
  },
]);

app.whenReady().then(async () => {

  //Create a cache directory in the user data path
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

  initializeDatabase();
  await createWindow();
}).catch((err) => {
  console.error("Failed to create window:", err);
  app.quit();
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

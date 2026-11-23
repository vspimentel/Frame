import { app, BrowserWindow, ipcMain, IpcMainEvent, session } from "electron";
import path from "node:path";
import AdmZip from 'adm-zip';
import fs from 'node:fs/promises';
import { parse } from 'csv-parse/sync';
import { normalizeTitle } from "../utils/common";
import { getAllMovies, getMovieByField, updateMovie } from "../database/services/movie-db-service";
import { ResultResponse } from "../types/common";
import { ActivityRow, LetterboxdImportResult, LetterboxdReview, LetterboxdSaveResponse, RatingRow, ReviewRow } from "../types/letterboxd";
import { searchMovies } from "./tmbd-service";
import { getMovieUnlistedByField, saveMovieUnlisted } from "../database/services/movie-unlisted-db-service";
import { getReviewByField, saveReview, updateReview } from "../database/services/review-db-service";
import { MovieUnlisted } from "../database/schema/movies-unlisted";
import { Review } from "../database/schema/review";
import { getActivity, saveActivity } from "../database/services/activity-db-service";
import { Movie } from "#types/movies";


const SIGN_IN_URL = "https://letterboxd.com/sign-in/";
const EXPORT_URL = "https://letterboxd.com/settings/data/";
const SAVE_PATH = '/api/v0/production-log-entries';
const SITE = "https://letterboxd.com";
const AUTH_COOKIE = "letterboxd.user";
const USERNAME_COOKIE = "letterboxd.signed.in.as";
const AUTH_COOKIES = [AUTH_COOKIE, 'letterboxd.user.CURRENT', USERNAME_COOKIE];

export const PARTITION = "persist:letterboxd";

const ses = () => session.fromPartition(PARTITION);

async function getLetterboxdUsername(): Promise<string | null> {
    const [cookie] = await ses().cookies.get({ url: SITE, name: USERNAME_COOKIE });
    return cookie?.value || null;
}

export async function isLoggedInToLetterboxd(): Promise<string | null> {
    const cookies = await ses().cookies.get({ url: SITE, name: AUTH_COOKIE });
    return cookies.length > 0 ? await getLetterboxdUsername() : null;
}

export async function loginToLetterboxd(parent: BrowserWindow): Promise<string | null> {
    if (await isLoggedInToLetterboxd()) return await getLetterboxdUsername();

    return new Promise((resolve) => {
        const win = new BrowserWindow({
            width: 1200,
            height: 800,
            parent,
            webPreferences: {
                partition: PARTITION,
                contextIsolation: true,
                nodeIntegration: false,
                sandbox: true
            }
        });

        const cookies = ses().cookies;
        let finished = false;

        const onCookieChanged = (_event: Electron.Event, cookie: Electron.Cookie, _cause: string, removed: boolean) => {
            if (!removed && cookie.name === AUTH_COOKIE) checkLogin(true);
        }

        const checkLogin = async (ok: boolean) => {
            if (finished) return;
            finished = true;
            cookies.removeListener("changed", onCookieChanged);
            const username = ok ? await getLetterboxdUsername() : null;
            resolve(username);
            if (!win.isDestroyed()) win.close();
        }

        cookies.on("changed", onCookieChanged);

        win.on("closed", () => {
            checkLogin(false);
        });

        win.loadURL(SIGN_IN_URL).catch(() => { })
    })
}
export async function logoutFromLetterboxd(): Promise<void> {
    await Promise.all(AUTH_COOKIES.map(cookieName => ses().cookies.remove(SITE, cookieName)));
}

function extractRowsFromCSVFile<T>(zipPath: string, fileName: string): T[] {
    const csv = new AdmZip(zipPath).getEntry(fileName);
    if (!csv) throw new Error(`File ${fileName} not found in the ZIP file`);
    const text = csv.getData().toString("utf-8");
    const rows = parse(text, { columns: true, skip_empty_lines: true, bom: true }) as T[];
    return rows;
}

async function matchAndUpdateRatings(file: string): Promise<number> {
    const movies = getAllMovies();

    const ratings = extractRowsFromCSVFile<RatingRow>(file, "ratings.csv");

    const index = new Map<string, RatingRow[]>();
    for (const rating of ratings) {
        const key = normalizeTitle(rating.Name);
        index.set(key, [...(index.get(key) || []), rating]);
    }

    let updated: number = 0;

    for (const movie of movies) {
        const key = normalizeTitle(movie.title || movie.folder);
        const candidates = index.get(key);
        if (!candidates?.length) continue;

        const movieYear = movie.releaseDate ? new Date(movie.releaseDate).getFullYear().toString() : undefined;
        let pick: RatingRow | undefined;

        if (candidates && movieYear) {
            pick = candidates
                .filter((c) => Math.abs(Number(c.Year) - Number(movieYear)) <= 1)
                .sort((a, b) => Math.abs(Number(a.Year) - Number(movieYear)) - Math.abs(Number(b.Year) - Number(movieYear)))[0];
        } else {
            pick = candidates?.[0];
        }

        if (pick) {
            if (movie.rating === Number(pick.Rating) * 2 * 10) continue;
            console.log(`Updating rating for ${movie.title} (${movie.tmbdId}) from ${movie.rating} to ${Number(pick.Rating) * 2 * 10}`);
            updated++;
            updateMovie(movie.id, { rating: Number(pick.Rating) * 2 * 10 });
        }
    }

    return updated;
}

async function searchAndUpdateActivities(file: string): Promise<number> {
    const movies = getAllMovies();

    const activities = extractRowsFromCSVFile<ActivityRow>(file, "diary.csv");
    const reviews = extractRowsFromCSVFile<ReviewRow>(file, "reviews.csv");

    let updated: number = 0;

    for (const activityRow of activities) {
        const activity = getActivity(activityRow["Letterboxd URI"].split("/").pop() || "");

        let movie: Movie | MovieUnlisted | undefined = undefined;

        if (activity) {
            movie = getMovieByField("id", activity.mediaId.toString()) || getMovieUnlistedByField("id", activity.id.toString()) as MovieUnlisted;
        } else {
            const tmdbResults = await searchMovies(activityRow.Name, Number(activityRow.Year));

            if (!tmdbResults.length) continue;

            movie = movies.find((m) => m.tmbdId === tmdbResults[0].id)
                || getMovieUnlistedByField("tmbdId", tmdbResults[0].id.toString()) as MovieUnlisted;

            if (!movie) {
                movie = saveMovieUnlisted({
                    tmbdId: tmdbResults[0].id,
                    title: tmdbResults[0].title,
                    poster: tmdbResults[0].poster_path || "",
                });
            }
        }

        if (!movie) continue;

        const reviewRow = reviews.find((review) => review["Letterboxd URI"] === activityRow["Letterboxd URI"]);
        let review: Review | undefined = undefined;
        if (activity) {
            review = activity.reviewId ? getReviewByField("id", activity.reviewId.toString()) : undefined;
            const rating = reviewRow?.Rating ? Number(reviewRow.Rating) * 2 * 10 : null;
            const text = reviewRow?.Review || null;
            if (reviewRow && review && (review.rating !== rating || review.review !== text)) {
                updateReview(review.id, {
                    rating: rating,
                    review: text,
                });
                updated++;
            }
        } else {
            const activityId = activityRow["Letterboxd URI"].split("/").pop() || "";
            const reviewId = (reviewRow?.["Letterboxd URI"] || activityRow["Letterboxd URI"]).split("/").pop() || "";
            review = saveReview({
                mediaId: movie.id,
                letterboxdId: reviewId,
                date: new Date(activityRow.Date).toISOString(),
                rating: Number(reviewRow?.Rating || activityRow.Rating) * 2 * 10,
                review: reviewRow?.Review || "",
                type: "movie",
            });

            saveActivity({
                kind: "movie-watched",
                letterboxdId: activityId,
                category: "movie",
                mediaId: movie.id,
                timestamp: new Date(activityRow.Date).toISOString(),
                reviewId: review ? review.id : undefined,
            });

            updated++;
        }

    }

    return updated;
}

export async function importDataFromLetterboxd(parent: BrowserWindow): Promise<LetterboxdImportResult> {
    if (!await isLoggedInToLetterboxd()) return { importedRatings: 0, importedActivities: 0 };

    const dir = path.join(app.getPath("userData"), "data", "letterboxd");
    const target = path.join(dir, "letterboxd-export.zip");

    return new Promise((resolve) => {
        const win = new BrowserWindow({
            width: 1200,
            height: 800,
            parent,
            webPreferences: {
                partition: PARTITION,
                contextIsolation: true,
                nodeIntegration: false,
                sandbox: true
            }
        });

        const ses = win.webContents.session;
        let downloaded = false
        let finished = false;

        const finish = (importedRatings: number, importedActivities: number) => {
            if (finished) return;
            finished = true;
            ses.removeListener("will-download", onDownload);
            resolve({ importedRatings, importedActivities });
            if (!win.isDestroyed()) win.close();
        }

        const onDownload = (_event: Electron.Event, item: Electron.DownloadItem, webContents: Electron.WebContents) => {
            if (webContents.id !== win.webContents.id) return;

            if (!item.getFilename().endsWith(".zip")) {
                item.cancel();
                return;
            }

            item.setSavePath(target);
            item.once("done", async (_event, state) => {
                try {
                    if (state === "completed" && !finished) {
                        downloaded = true;
                        if (!win.isDestroyed()) win.close();
                        const importedRatings = await matchAndUpdateRatings(target);
                        const importedActivities = await searchAndUpdateActivities(target);
                        finish(importedRatings, importedActivities);
                    } else {
                        finish(0, 0);
                    }
                } catch (error) {
                    console.error("Error processing ratings import:", error);
                    finish(0, 0);
                } finally {
                    await fs.rm(target, { force: true });
                }
            });
        }

        ses.on("will-download", onDownload);
        win.on("closed", () => {
            if (!downloaded) finish(0, 0);
        });
        win.loadURL(EXPORT_URL).catch(() => { })
    });
}

async function openReviewWindow(win: BrowserWindow, movieId: number): Promise<boolean> {
    const movie = getMovieByField("id", movieId.toString());
    if (!movie?.tmbdId) return false;

    try {
        await win.loadURL(`https://letterboxd.com/tmdb/${movie?.tmbdId}/`);
    } catch (error) {
        console.error("Error loading Letterboxd TMDB page:", error);
        return false;
    }

    if (win.isDestroyed()) {
        console.error("Error: Review window is destroyed");
        return false;
    }

    const filmUrl = new URL(win.webContents.getURL());
    if (!filmUrl.pathname.startsWith("/film/")) return false;
    const reviewUrl = `${filmUrl.origin}${filmUrl.pathname}review/`;

    try {
        await win.loadURL(reviewUrl);
    } catch (error) {
        console.error("Error loading Letterboxd review page:", error);
        return false;
    }

    if (win.isDestroyed()) {
        console.error("Error: Review window is destroyed");
        return false;
    }

    win.show();
    return true;
}


function getLogId(body: string): string | null {
    try {
        const json = JSON.parse(body) as LetterboxdSaveResponse;
        const logId = json.logEntry.id;
        if (!logId) return null;
        return logId
    } catch {
        return null;
    }
}

export async function makeReviewOnLetterboxd(parent: BrowserWindow, movieId: number): Promise<ResultResponse> {
    return new Promise((resolve) => {
        const win = new BrowserWindow({
            width: 1200,
            height: 800,
            parent,
            webPreferences: {
                partition: PARTITION,
                contextIsolation: true,
                nodeIntegration: false,
                sandbox: true,
                preload: path.join(__dirname, "../../preload/preload-review.js"),
            }
        });

        const dbg = win.webContents.debugger;
        const posts = new Set<string>();
        const statuses = new Map<string, number>();
        let finished = false;
        let pending: LetterboxdReview | null = null;

        const onReviewSubmitted = (e: IpcMainEvent, review: LetterboxdReview) => {
            if (e.sender !== win.webContents) return;
            pending = review;
        }
        ipcMain.on("letterboxdReviewSubmitted", onReviewSubmitted);

        const finish = (data: LetterboxdReview | null) => {
            if (finished) return;
            finished = true;
            ipcMain.removeListener("letterboxdReviewSubmitted", onReviewSubmitted);
            if (!win.isDestroyed() && dbg.isAttached()) dbg.detach();
            try {
                const rating = data?.rating ? data?.rating * 2 * 10 : null;
                const date = new Date().toISOString();
                updateMovie(movieId, { rating: rating });
                const review = saveReview({
                    mediaId: movieId,
                    letterboxdId: data?.id || '',
                    date: date,
                    type: "movie",
                    rating: rating || null,
                    review: data?.review || '',
                })
                saveActivity({
                    kind: "movie-watched",
                    letterboxdId: data?.id || '',
                    category: "movie",
                    mediaId: movieId,
                    timestamp: date,
                    reviewId: review.id,
                })
            } catch (error) {
                console.error("Failed to save the Letterboxd activity and review:", error);
            }

            resolve({
                success: data !== null,
                message: data ? "Review submitted successfully." : "Failed to submit the review.",
            });
            if (!win.isDestroyed()) win.close();
        }

        try {
            dbg.attach('1.3');
            dbg.sendCommand('Network.enable').catch((e) => console.error('Failed to enable Network domain:', e));
        } catch (error) {
            console.error('Failed to attach the debugger:', error);
        }

        dbg.on('message', async (_e, method, params) => {
            if (method === 'Network.requestWillBeSent' && params.request.method === 'POST' && params.request.url.includes(SAVE_PATH)) {
                posts.add(params.requestId);
            }
            if (method === 'Network.responseReceived' && posts.has(params.requestId)) {
                statuses.set(params.requestId, params.response.status);
            }
            if (method === 'Network.loadingFinished' && statuses.has(params.requestId)) {
                const status = statuses.get(params.requestId)!;
                statuses.delete(params.requestId);
                if (status >= 400) return finish(null);

                let body = '';
                try {
                    const res = await dbg.sendCommand('Network.getResponseBody', { requestId: params.requestId });
                    body = res.base64Encoded ? Buffer.from(res.body, 'base64').toString('utf8') : res.body;
                } catch (error) {
                    console.error('Failed to read the response body:', error);
                }

                const logId = getLogId(body);
                finish(pending ? { ...pending, id: logId || '' } : null);
            }
        });

        win.on('closed', () => finish(null));

        openReviewWindow(win, movieId).then((opened) => {
            console.log(`Review window opened: ${opened}`);
            if (!opened) finish(null);
        });
    })
}


import { app, BrowserWindow, ipcMain, IpcMainEvent, session } from "electron";
import path from "node:path";
import AdmZip from 'adm-zip';
import fs from 'node:fs/promises';
import { parse } from 'csv-parse/sync';
import { normalizeTitle } from "../utils/common";
import { getMovie, getMovies, updateMovie } from "../database/services/movie-db-service";
import { ResultResponse } from "../types/common";
import { ActivityRow, LetterboxdImportResult, LetterboxdReview, LetterboxdSaveResponse, RatingRow, ReviewRow } from "../types/letterboxd";
import { searchMovies } from "./tmdb-service";
import { deleteReview, getReview, getReviewsForMedia, saveReview, updateReview } from "../database/services/review-db-service";
import { Review } from "../database/schema/review";
import { getActivities, saveActivity, updateActivity } from "../database/services/activity-db-service";
import { and, eq, isNotNull } from "drizzle-orm";
import { Activity } from "../database/schema/activity";
import pLimit from "p-limit";
import { mediaHandlers } from "../utils/handlers";
import { deleteActivity } from "../actions/history";
import { Movie } from "../database/schema/movie";
import console from "node:console";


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
    const movies = getMovies();

    const ratings = extractRowsFromCSVFile<RatingRow>(file, "ratings.csv");

    const index = new Map<string, RatingRow[]>();
    for (const rating of ratings) {
        const key = normalizeTitle(rating.Name);
        index.set(key, [...(index.get(key) || []), rating]);
    }

    let updated: number = 0;

    for (const movie of movies) {
        if (!movie.title) continue;

        const key = normalizeTitle(movie.title);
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
            console.log(`Updating rating for ${movie.title} (${movieYear}) from ${movie.rating} to ${Number(pick.Rating) * 2 * 10}`);
            const reviews = getReviewsForMedia(movie.id, movie.tmbdId || movie.id)
                .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
            const lastReview = reviews[0];
            const letterboxdId = pick["Letterboxd URI"].split("/").filter(Boolean).pop() || null;
            if (!lastReview || (lastReview.date !== pick.Date && lastReview.rating !== Number(pick.Rating) * 2 * 10)) {
                saveReview({
                    mediaId: movie.id,
                    mediaApiId: movie.tmbdId,
                    type: "movie",
                    letterboxdId: letterboxdId,
                    date: pick.Date,
                    rating: Number(pick.Rating) * 2 * 10,
                    review: null,
                });
            }
            updateMovie(movie.id, { rating: Number(pick.Rating) * 2 * 10 });
            updated++;
        }
    }

    return updated;
}


async function searchAndUpdateActivities(file: string): Promise<number> {
    const activityRows = extractRowsFromCSVFile<ActivityRow>(file, "diary.csv");
    const reviewRows = extractRowsFromCSVFile<ReviewRow>(file, "reviews.csv");

    const extractId = (url: string): string | null => {
        const parts = url.split("/").filter(Boolean);
        if (parts.length < 2) return null;
        return parts[parts.length - 1];
    }

    const handler = mediaHandlers.movie;

    const remoteReviews = new Map(
        reviewRows.flatMap((r) => {
            const id = extractId(r["Letterboxd URI"]);
            return id ? [[id, r] as const] : [];
        })
    );

    const localActivities = new Map(
        getActivities(and(
            eq(Activity.kind, "movie-watched"),
            isNotNull(Activity.letterboxdId),
        )).map((a) => [a.letterboxdId!, a] as const)
    );

    const remoteActivities = new Set(
        activityRows.map((r) => extractId(r["Letterboxd URI"])).filter((id): id is string => !!id)
    );

    const activitiesToDelete = [...localActivities.values()].filter(
        (a) => !remoteActivities.has(a.letterboxdId!)
    );

    const activitiesToCreate = activityRows.filter((r) => {
        const id = extractId(r["Letterboxd URI"]);
        return id && !localActivities.has(id);
    });

    const limit = pLimit(5);
    const tmdbResults = new Map(
        await Promise.all(
            activitiesToCreate.map((row) =>
                limit(async () => {
                    const results = await searchMovies(row.Name, Number(row.Year));
                    return [extractId(row["Letterboxd URI"])!, results[0]] as const;
                })
            )
        )
    );

    let updated = 0;

    for (const row of activityRows) {
        const letterboxdId = extractId(row["Letterboxd URI"]);
        if (!letterboxdId) continue;

        const reviewRow = remoteReviews.get(letterboxdId);
        const rating = reviewRow?.Rating ? Number(reviewRow.Rating) * 2 * 10 :
            row.Rating ? Number(row.Rating) * 2 * 10 : null;
        const text = reviewRow?.Review || null;
        const date = new Date(row.Date).toISOString();

        const localActivity = localActivities.get(letterboxdId);

        if (localActivity) {
            const resolved = handler.resolve(localActivity.mediaId, localActivity.mediaApiId);
            if (!resolved) continue;

            if (localActivity.mediaId !== resolved.media.id) {
                updateActivity(localActivity.id, { mediaId: resolved.media.id });
            }

            const localReview = localActivity.reviewId
                ? getReview(eq(Review.id, localActivity.reviewId))
                : undefined;

            if (localReview && localReview.mediaId !== resolved.media.id) {
                const localReviews = getReviewsForMedia(localActivity.mediaId, localActivity.mediaApiId);
                for (const review of localReviews) {
                    updateReview(review.id, { mediaId: resolved.media.id });
                }
            }

            const hasRemoteReview = rating !== null || text !== null;
            let changed = false;

            if (!hasRemoteReview) {
                if (localActivity.reviewId) {
                    console.log(`Deleting review for ${resolved.media.title} (Letterboxd ID: ${letterboxdId})`);
                    if (localReview) deleteReview(localReview.id);
                    updateActivity(localActivity.id, { reviewId: null });
                    handler.onReviewDeleted(localActivity.mediaId, localActivity.mediaApiId);
                    changed = true;
                }
            } else if (localReview) {
                if (localReview.rating !== rating || (localReview.review || null) !== text) {
                    console.log(`Updating review for ${resolved.media.title} (Letterboxd ID: ${letterboxdId})`);
                    updateReview(localReview.id, { rating, review: text });
                    handler.onReviewSaved(localActivity.mediaId, localActivity.mediaApiId, rating);
                    changed = true;
                }
            } else {
                console.log(`Creating review for ${resolved.media.title} (Letterboxd ID: ${letterboxdId})`);
                const newReview = saveReview({
                    mediaId: resolved.media.id,
                    type: "movie",
                    mediaApiId: resolved.media.tmbdId,
                    letterboxdId,
                    date,
                    rating,
                    review: text,
                });
                updateActivity(localActivity.id, { reviewId: newReview.id });
                handler.onReviewSaved(localActivity.mediaId, localActivity.mediaApiId, rating);
                changed = true;
            }

            if (changed) updated++;
            continue;
        }

        const result = tmdbResults.get(letterboxdId);
        if (!result) continue;

        const { media: movie } = handler.findOrCreate(result);

        console.log(`Creating activity for ${movie.title} (Letterboxd ID: ${letterboxdId})`);

        const newReview = saveReview({
            mediaId: movie.id,
            type: "movie",
            mediaApiId: movie.tmbdId,
            letterboxdId,
            date,
            rating,
            review: text,
        });

        saveActivity({
            kind: "movie-watched",
            mediaId: movie.id,
            mediaApiId: movie.tmbdId,
            letterboxdId,
            category: "movie",
            title: movie.title!,
            timestamp: date,
            reviewId: newReview.id,
        });

        handler.onReviewSaved(movie.id, movie.tmbdId, rating);
        updated++;
    }

    for (const activity of activitiesToDelete) {
        if (activity.reviewId) {
            const review = getReview(eq(Review.id, activity.reviewId));
            if (review) {
                deleteReview(review.id);
                handler.onReviewDeleted(activity.mediaId, activity.mediaApiId);
            }
        }

        deleteActivity(activity.id);

        const remaining = getActivities(and(
            eq(Activity.mediaId, activity.mediaId),
            activity.mediaApiId ? eq(Activity.mediaApiId, activity.mediaApiId) : undefined,
        ));
        if (remaining.length === 0) {
            handler.onActivityDeleted(activity.mediaId, activity.mediaApiId);
        }

        console.log("Deleted activity: " + updated)
        updated++;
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
                        const importedActivities = await searchAndUpdateActivities(target);
                        const importedRatings = await matchAndUpdateRatings(target);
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
    const movie = getMovie(eq(Movie.id, movieId));
    if (!movie?.tmbdId) return false;

    console.log(`Opening Letterboxd review window for movie: ${movie.title} (TMDB ID: ${movie.tmbdId})`);

    try {
        await win.loadURL(`https://letterboxd.com/tmdb/${movie?.tmbdId}/`);
        console.log(`Loaded Letterboxd TMDB page: ${win.webContents.getURL()}`);
    } catch (error) {
        console.error("Error loading Letterboxd TMDB page:", error);
        return false;
    }

    if (win.isDestroyed()) {
        console.error("Error: Review window is destroyed");
        return false;
    }

    const filmUrl = new URL(win.webContents.getURL());
    console.log(`Loaded Letterboxd TMDB page: ${filmUrl.href}`);
    if (!filmUrl.pathname.startsWith("/film/")) return false;
    const reviewUrl = `${filmUrl.origin}${filmUrl.pathname}review/`;

    try {
        console.log(`Loading Letterboxd review page: ${reviewUrl}`);
        await win.loadURL(reviewUrl);
        console.log(`Loaded Letterboxd review page: ${win.webContents.getURL()}`);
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
                const movie = getMovie(eq(Movie.id, movieId));

                if (!data || !movie || !movie.tmbdId) {
                    resolve({ success: false, message: "Failed to update the movie with the new rating." });
                    return;
                }

                updateMovie(movie.id, { rating: rating });

                const review = saveReview({
                    mediaId: movie.id,
                    mediaApiId: movie.tmbdId,
                    letterboxdId: data.id,
                    date: date,
                    type: "movie",
                    rating: rating,
                    review: data.review,
                })
                saveActivity({
                    mediaId: movie.id,
                    mediaApiId: movie.tmbdId,
                    kind: "movie-watched",
                    letterboxdId: data.id,
                    category: "movie",
                    title: movie.title!,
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
        }).catch((error) => {
            console.error("Error opening review window:", error);
            finish(null);
        });
    })
}


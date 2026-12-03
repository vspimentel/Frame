import { app, BrowserWindow, ipcMain, IpcMainEvent, session } from "electron";
import path from "node:path";
import AdmZip from "adm-zip";
import fs from "node:fs/promises";
import { parse } from "csv-parse/sync";
import { normalizeTitle } from "../../utils/common";
import { getMovie, getMovies, updateMovie } from "../../database/services/movie-db-service";
import { ResultResponse } from "../../types/common";
import { ActivityRow, LetterboxdImportResult, LetterboxdReview, LetterboxdSavePayload, LetterboxdSaveResponse, RatingRow, ReviewRow } from "../../types/letterboxd";
import { deleteReview, getReview, getReviewsForMedia, saveReview, updateReview } from "../../database/services/review-db-service";
import { Review } from "../../database/schema/review";
import { deleteActivity, getActivities, saveActivity, updateActivity } from "../../database/services/activity-db-service";
import { and, eq, isNotNull } from "drizzle-orm";
import { Activity } from "../../database/schema/activity";
import pLimit from "p-limit";
import { mediaHandlers } from "../../utils/handlers";
import { Movie } from "../../database/schema/movie";
import { searchMovies } from "./tmdb-movie-service";
import { TMDBMovieResult } from "../../types/tmdb";

const SIGN_IN_URL = "https://letterboxd.com/sign-in/";
const EXPORT_URL = "https://letterboxd.com/settings/data/";
const SAVE_PATH = "/api/v0/production-log-entries";
const SITE = "https://letterboxd.com";
const AUTH_COOKIE = "letterboxd.user";
const USERNAME_COOKIE = "letterboxd.signed.in.as";
const AUTH_COOKIES = [AUTH_COOKIE, "letterboxd.user.CURRENT", USERNAME_COOKIE];

export const PARTITION = "persist:letterboxd";

const ses = () => session.fromPartition(PARTITION);

const toStoredRating = (rating: string | number) => Number(rating) * 2 * 10;

const titleKey = (title: string) => normalizeTitle(title).toLowerCase();

function toISO(value?: string): string | null {
    if (!value) return null;
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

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

        const finish = (username: string | null) => {
            if (finished) return;
            finished = true;
            cookies.removeListener("changed", onCookieChanged);
            resolve(username);
            if (!win.isDestroyed()) win.close();
        };

        const onCookieChanged = async (_event: Electron.Event, cookie: Electron.Cookie, _cause: string, removed: boolean) => {
            if (removed || (cookie.name !== AUTH_COOKIE && cookie.name !== USERNAME_COOKIE)) return;
            const username = await isLoggedInToLetterboxd();
            if (username) finish(username);
        };

        cookies.on("changed", onCookieChanged);

        win.on("closed", () => finish(null));

        win.loadURL(SIGN_IN_URL).catch(() => { });
    });
}

export async function logoutFromLetterboxd(): Promise<void> {
    await Promise.all(AUTH_COOKIES.map(cookieName => ses().cookies.remove(SITE, cookieName)));
}

function extractRowsFromCSVFile<T>(zipPath: string, fileName: string): T[] {
    const csv = new AdmZip(zipPath).getEntry(fileName);
    if (!csv) throw new Error(`File ${fileName} not found in the ZIP file`);
    const text = csv.getData().toString("utf-8");
    return parse(text, { columns: true, skip_empty_lines: true, bom: true }) as T[];
}

async function matchAndUpdateRatings(file: string): Promise<number> {
    const movies = getMovies();
    const ratings = extractRowsFromCSVFile<RatingRow>(file, "ratings.csv");

    const index = new Map<string, RatingRow[]>();
    for (const rating of ratings) {
        const key = titleKey(rating.Name);
        const list = index.get(key);
        if (list) list.push(rating);
        else index.set(key, [rating]);
    }

    let updated = 0;

    for (const movie of movies) {
        const keys = new Set([movie.title, movie.originalTitle].filter((t): t is string => !!t).map(titleKey));
        const candidates = [...keys].flatMap((key) => index.get(key) ?? []);
        if (!candidates.length) continue;

        const movieYear = movie.releaseDate ? new Date(movie.releaseDate).getFullYear() : NaN;
        let pick: RatingRow | undefined;

        if (!Number.isNaN(movieYear)) {
            pick = candidates
                .filter((c) => Math.abs(Number(c.Year) - movieYear) <= 1)
                .sort((a, b) => Math.abs(Number(a.Year) - movieYear) - Math.abs(Number(b.Year) - movieYear))[0];
        } else {
            pick = candidates[0];
        }

        if (!pick) continue;

        const newRating = toStoredRating(pick.Rating);
        if (Number.isNaN(newRating) || movie.rating === newRating) continue;

        console.log(`Updating rating for ${movie.title} (${movieYear}) from ${movie.rating} to ${newRating}`);

        const lastReview = getReviewsForMedia(movie.id, movie.tmbdId || movie.id)
            .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())[0];

        if (!lastReview || lastReview.rating !== newRating) {
            saveReview({
                mediaId: movie.id,
                mediaApiId: movie.tmbdId,
                type: "movie",
                letterboxdId: pick["Letterboxd URI"].split("/").filter(Boolean).pop() || null,
                date: toISO(pick.Date) ?? new Date().toISOString(),
                rating: newRating,
                review: null,
            });
        }

        updateMovie(movie.id, { rating: newRating });
        updated++;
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
    };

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
        ))
            .filter((a) => !!a.letterboxdId)
            .map((a) => [a.letterboxdId!, a] as const)
    );

    const remoteActivities = new Set(
        activityRows.map((r) => extractId(r["Letterboxd URI"])).filter((id): id is string => !!id)
    );

    const activitiesToDelete = remoteActivities.size === 0
        ? []
        : [...localActivities.values()].filter((a) => !remoteActivities.has(a.letterboxdId!));

    const activitiesToCreate = activityRows.filter((r) => {
        const id = extractId(r["Letterboxd URI"]);
        return id && !localActivities.has(id);
    });

    const limit = pLimit(5);
    const searchCache = new Map<string, Promise<TMDBMovieResult | undefined>>();
    const findOnTMDB = (name: string, year: string) => {
        const key = `${name}|${year}`;
        let request = searchCache.get(key);
        if (!request) {
            request = limit(async () => {
                try {
                    return (await searchMovies(name, Number(year) || undefined))[0];
                } catch (error) {
                    console.error(`TMDB search failed for "${name}" (${year}):`, error);
                    return undefined;
                }
            });
            searchCache.set(key, request);
        }
        return request;
    };

    const tmdbResults = new Map(
        await Promise.all(
            activitiesToCreate.map(async (row) =>
                [extractId(row["Letterboxd URI"])!, await findOnTMDB(row.Name, row.Year)] as const
            )
        )
    );

    let updated = 0;

    for (const row of activityRows) {
        const letterboxdId = extractId(row["Letterboxd URI"]);
        if (!letterboxdId) continue;

        const date = toISO(row.Date);
        if (!date) continue;

        const reviewRow = remoteReviews.get(letterboxdId);
        const rating = reviewRow?.Rating ? toStoredRating(reviewRow.Rating) :
            row.Rating ? toStoredRating(row.Rating) : null;
        const text = reviewRow?.Review || null;
        const hasRemoteReview = rating !== null || text !== null;

        const localActivity = localActivities.get(letterboxdId);

        if (localActivity) {
            const resolved = handler.resolve(localActivity.mediaId, localActivity.mediaApiId);
            if (!resolved) continue;

            const mediaId = resolved.media.id;

            if (localActivity.mediaId !== mediaId) {
                updateActivity(localActivity.id, { mediaId });
            }

            const localReview = localActivity.reviewId
                ? getReview(eq(Review.id, localActivity.reviewId))
                : undefined;

            if (localReview && localReview.mediaId !== mediaId) {
                const localReviews = getReviewsForMedia(localActivity.mediaId, localActivity.mediaApiId);
                for (const review of localReviews) {
                    updateReview(review.id, { mediaId });
                }
            }

            let changed = false;

            if (!hasRemoteReview) {
                if (localActivity.reviewId) {
                    console.log(`Deleting review for ${resolved.media.title} (Letterboxd ID: ${letterboxdId})`);
                    if (localReview) deleteReview(localReview.id);
                    updateActivity(localActivity.id, { reviewId: null });
                    handler.onReviewDeleted(mediaId, localActivity.mediaApiId);
                    changed = true;
                }
            } else if (localReview) {
                if (localReview.rating !== rating || (localReview.review || null) !== text) {
                    console.log(`Updating review for ${resolved.media.title} (Letterboxd ID: ${letterboxdId})`);
                    updateReview(localReview.id, { rating, review: text });
                    handler.onReviewSaved(mediaId, localActivity.mediaApiId, rating);
                    changed = true;
                }
            } else {
                console.log(`Creating review for ${resolved.media.title} (Letterboxd ID: ${letterboxdId})`);
                const newReview = saveReview({
                    mediaId,
                    type: "movie",
                    mediaApiId: resolved.media.tmbdId,
                    letterboxdId,
                    date,
                    rating,
                    review: text,
                });
                updateActivity(localActivity.id, { reviewId: newReview.id });
                handler.onReviewSaved(mediaId, localActivity.mediaApiId, rating);
                changed = true;
            }

            if (changed) updated++;
            continue;
        }

        const result = tmdbResults.get(letterboxdId);
        if (!result) continue;

        const { media: movie } = handler.findOrCreate(result.id, result.title, result.poster_path);

        console.log(`Creating activity for ${movie.title} (Letterboxd ID: ${letterboxdId})`);

        const newReview = hasRemoteReview
            ? saveReview({
                mediaId: movie.id,
                type: "movie",
                mediaApiId: movie.tmbdId,
                letterboxdId,
                date,
                rating,
                review: text,
            })
            : null;

        saveActivity({
            kind: "movie-watched",
            mediaId: movie.id,
            mediaApiId: movie.tmbdId,
            letterboxdId,
            category: "movie",
            title: movie.title ?? row.Name,
            timestamp: date,
            reviewId: newReview?.id ?? null,
        });

        if (newReview) handler.onReviewSaved(movie.id, movie.tmbdId, rating);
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

        console.log(`Deleted activity ${activity.id} (Letterboxd ID: ${activity.letterboxdId})`);
        updated++;
    }

    return updated;
}

export async function importDataFromLetterboxd(parent: BrowserWindow): Promise<LetterboxdImportResult> {
    if (!await isLoggedInToLetterboxd()) return { importedRatings: 0, importedActivities: 0 };

    const dir = path.join(app.getPath("userData"), "data", "letterboxd");
    const target = path.join(dir, "letterboxd-export.zip");

    await fs.mkdir(dir, { recursive: true });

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

        const winSession = win.webContents.session;
        let downloaded = false;
        let finished = false;

        const finish = (importedRatings: number, importedActivities: number) => {
            if (finished) return;
            finished = true;
            winSession.removeListener("will-download", onDownload);
            resolve({ importedRatings, importedActivities });
            if (!win.isDestroyed()) win.close();
        };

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
        };

        winSession.on("will-download", onDownload);
        win.on("closed", () => {
            if (!downloaded) finish(0, 0);
        });
        win.loadURL(EXPORT_URL).catch(() => { });
    });
}

const LOAD_TIMEOUT_MS = 30_000;

function navigate(win: BrowserWindow, url: string): Promise<void> {
    return new Promise((resolve, reject) => {
        const contents = win.webContents;

        const done = (error?: Error) => {
            clearTimeout(timer);
            if (!win.isDestroyed()) {
                contents.removeListener("dom-ready", onReady);
                contents.removeListener("did-fail-load", onFail);
            }
            win.removeListener("closed", onClosed);
            if (error) reject(error);
            else resolve();
        };

        const onReady = () => done();
        const onClosed = () => done(new Error("Window closed while loading"));
        const onFail = (_e: Electron.Event, code: number, description: string, _url: string, isMainFrame: boolean) => {
            if (isMainFrame && code !== -3) done(new Error(`${description} (${code})`));
        };
        const timer = setTimeout(() => done(new Error(`Timed out loading ${url}`)), LOAD_TIMEOUT_MS);

        contents.on("dom-ready", onReady);
        contents.on("did-fail-load", onFail);
        win.once("closed", onClosed);

        contents.loadURL(url).catch(() => { });
    });
}

async function openReviewWindow(win: BrowserWindow, movieId: number): Promise<boolean> {
    const movie = getMovie(eq(Movie.id, movieId));
    if (!movie?.tmbdId) return false;

    console.log(`Opening Letterboxd review window for movie: ${movie.title} (TMDB ID: ${movie.tmbdId})`);

    try {
        await navigate(win, `https://letterboxd.com/tmdb/${movie.tmbdId}/`);
    } catch (error) {
        console.error("Error loading Letterboxd TMDB page:", error);
        return false;
    }

    if (win.isDestroyed()) return false;

    const filmUrl = new URL(win.webContents.getURL());
    console.log(`Loaded Letterboxd film page: ${filmUrl.href}`);
    if (!filmUrl.pathname.startsWith("/film/")) return false;

    const reviewUrl = `${filmUrl.origin}${filmUrl.pathname.replace(/\/?$/, "/")}review/`;

    try {
        console.log(`Loading Letterboxd review page: ${reviewUrl}`);
        await navigate(win, reviewUrl);
    } catch (error) {
        console.error("Error loading Letterboxd review page:", error);
        return false;
    }

    if (win.isDestroyed()) return false;

    win.show();
    win.focus();
    return true;
}

function getLogId(body: string): string | null {
    try {
        const json = JSON.parse(body) as LetterboxdSaveResponse;
        return json.logEntry.id || null;
    } catch {
        return null;
    }
}

function parseSavePayload(raw: string | undefined): LetterboxdReview | null {
    if (!raw) return null;

    try {
        const payload = JSON.parse(raw) as LetterboxdSavePayload;
        const review = payload.review;

        return {
            rating: Number(payload.rating) || 0,
            review: typeof review === "string" ? review : review?.text ?? "",
            liked: !!payload.like,
            rewatch: !!payload.diaryDetails?.rewatch,
            containsSpoilers: typeof review === "object" ? !!review?.containsSpoilers : false,
            addToDiary: !!payload.diaryDetails,
            watchedDate: payload.diaryDetails?.diaryDate ?? "",
            tags: (payload.tags ?? []).join(", "),
        };
    } catch (error) {
        console.error("Failed to parse the Letterboxd save payload:", error);
        return null;
    }
}

export async function makeReviewOnLetterboxd(parent: BrowserWindow, movieId: number): Promise<ResultResponse> {
    return new Promise((resolve) => {
        const win = new BrowserWindow({
            width: 1200,
            height: 800,
            show: false,
            parent,
            webPreferences: {
                partition: PARTITION,
                contextIsolation: true,
                nodeIntegration: false,
                sandbox: true,
            }
        });

        const dbg = win.webContents.debugger;
        const posts = new Set<string>();
        const statuses = new Map<string, number>();
        const requestBodies = new Map<string, string | undefined>();
        let finished = false;

        const finish = (data: LetterboxdReview | null) => {
            if (finished) return;
            finished = true;
            if (!win.isDestroyed() && dbg.isAttached()) dbg.detach();

            let result: ResultResponse = { success: false, message: "Failed to submit the review." };

            if (data) {
                try {
                    const movie = getMovie(eq(Movie.id, movieId));

                    if (!movie || !movie.tmbdId) {
                        result = { success: false, message: "The review was posted, but the movie was not found in the app." };
                    } else {
                        const rating = data.rating ? data.rating * 2 * 10 : null;
                        const date = new Date().toISOString();
                        const letterboxdId = data.id || null;

                        updateMovie(movie.id, { rating });

                        const review = saveReview({
                            mediaId: movie.id,
                            mediaApiId: movie.tmbdId,
                            letterboxdId,
                            date,
                            type: "movie",
                            rating,
                            review: data.review,
                        });
                        saveActivity({
                            mediaId: movie.id,
                            mediaApiId: movie.tmbdId,
                            kind: "movie-watched",
                            letterboxdId,
                            category: "movie",
                            title: movie.title ?? movie.folder ?? "Unknown",
                            timestamp: date,
                            reviewId: review.id,
                        });

                        result = { success: true, message: "Review submitted successfully." };
                    }
                } catch (error) {
                    console.error("Failed to save the Letterboxd activity and review:", error);
                    result = { success: false, message: "The review was posted, but it could not be saved in the app." };
                }
            }

            resolve(result);
            if (!win.isDestroyed()) win.close();
        };

        try {
            dbg.attach("1.3");
            dbg.sendCommand("Network.enable").catch((e) => console.error("Failed to enable Network domain:", e));
        } catch (error) {
            console.error("Failed to attach the debugger:", error);
            finish(null);
            return;
        }

        dbg.on("message", async (_e, method, params) => {
            if (method === "Network.requestWillBeSent" && params.request.method === "POST" && params.request.url.includes(SAVE_PATH)) {
                posts.add(params.requestId);
                requestBodies.set(params.requestId, params.request.postData);
            }
            if (method === "Network.responseReceived" && posts.has(params.requestId)) {
                statuses.set(params.requestId, params.response.status);
            }
            if (method === "Network.loadingFinished" && statuses.has(params.requestId)) {
                const requestId: string = params.requestId;
                const status = statuses.get(requestId)!;
                statuses.delete(requestId);
                posts.delete(requestId);
                const postData = requestBodies.get(requestId);
                requestBodies.delete(requestId);

                if (status >= 400) return finish(null);

                let responseBody = "";
                try {
                    const res = await dbg.sendCommand("Network.getResponseBody", { requestId });
                    responseBody = res.base64Encoded ? Buffer.from(res.body, "base64").toString("utf8") : res.body;
                } catch (error) {
                    console.error("Failed to read the response body:", error);
                }

                let requestBody = postData;
                if (!requestBody) {
                    try {
                        const res = await dbg.sendCommand("Network.getRequestPostData", { requestId });
                        requestBody = res.postData;
                    } catch (error) {
                        console.error("Failed to read the request body:", error);
                    }
                }

                const data = parseSavePayload(requestBody);
                finish(data ? { ...data, id: getLogId(responseBody) || undefined } : null);
            }
        });

        win.on("closed", () => finish(null));

        openReviewWindow(win, movieId).then((opened) => {
            if (!opened) finish(null);
        }).catch((error) => {
            console.error("Error opening review window:", error);
            finish(null);
        });
    });
}
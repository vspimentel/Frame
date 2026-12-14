import { app, BrowserWindow, safeStorage } from "electron";
import fs from "node:fs/promises";
import path from "node:path";
import { AnilistActivity, AnilistActivityResponse, AnilistImportResponse, AnilistImportResult, AnilistListEntry, AnilistProgressUpdate, AnilistUser, AnilistUserResponse } from "../../types/anilist";
import { requestAniList } from "./anilist-service";
import { getConfig } from "../config-service";
import { getReview, saveReview, updateReview } from "../../database/services/review-db-service";
import { deleteActivity, getActivities, getLastActivity, saveActivity, updateActivity } from "../../database/services/activity-db-service";
import { Activity } from "../../database/schema/activity";
import { and, eq, inArray, isNotNull } from "drizzle-orm";
import { getAnimeUnlisted } from "../../database/services/anime-unlisted-db-service";
import { AnimeUnlisted } from "../../database/schema/anime-unlisted";
import { getAnimeList, updateAnime } from "../../database/services/anime-db-service";
import { mediaHandlers } from "../../utils/handlers";
import { getEpisodes } from "../../database/services/episode-db-service";
import { Episode } from "../../database/schema/episodes";
import { Review } from "../../database/schema/review";

const REDIRECT_URI = "http://localhost/anilist-callback";
const ANILIST_PARTITION = "persist:anilist";

const tokenPath = () => path.join(app.getPath("userData"), "config", "anilist-token.bin");

async function saveToken(token: string) {
    await fs.mkdir(path.dirname(tokenPath()), { recursive: true });
    const data = safeStorage.isEncryptionAvailable()
        ? safeStorage.encryptString(token)
        : Buffer.from(token, "utf8");
    await fs.writeFile(tokenPath(), data);
}

export async function getAnilistToken(): Promise<string | null> {
    try {
        const data = await fs.readFile(tokenPath());
        return safeStorage.isEncryptionAvailable() ? safeStorage.decryptString(data) : data.toString("utf8");
    } catch {
        return null;
    }
}

async function clearToken() {
    await fs.rm(tokenPath(), { force: true });
}

export async function getAnilistUser(): Promise<AnilistUser | null> {
    if (!(await getAnilistToken())) return null;
    try {
        const data = await requestAniList<AnilistUserResponse>(`query { Viewer { id name } }`);
        return data.Viewer;
    } catch {
        return null;
    }
}

export async function isLoggedInToAnilist(): Promise<string | null> {
    return (await getAnilistUser())?.name ?? null;
}

export function loginToAnilist(parent: BrowserWindow): Promise<string | null> {
    const CLIENT_ID = getConfig().anilistKey;
    const AUTH_URL = `https://anilist.co/api/v2/oauth/authorize?client_id=${CLIENT_ID}&response_type=token`;

    if (!CLIENT_ID) return Promise.resolve(null);

    return new Promise((resolve) => {
        const win = new BrowserWindow({
            width: 520,
            height: 720,
            parent,
            modal: true,
            webPreferences: {
                partition: ANILIST_PARTITION,
                contextIsolation: true,
                nodeIntegration: false,
                sandbox: true,
            },
        });

        let finished = false;
        const finish = (user: AnilistUser | null) => {
            if (finished) return;
            finished = true;
            resolve(user?.name ?? null);
            if (!win.isDestroyed()) win.close();
        };

        const onNavigate = async (event: Electron.Event & { url: string }) => {
            if (!event.url.startsWith(REDIRECT_URI)) return;
            event.preventDefault();

            const params = new URLSearchParams(new URL(event.url).hash.slice(1));
            const token = params.get("access_token");
            if (!token) return finish(null);

            await saveToken(token);
            finish(await getAnilistUser());
        };

        win.webContents.on("will-redirect", onNavigate as any);
        win.webContents.on("will-navigate", onNavigate as any);
        win.on("closed", () => finish(null));

        win.loadURL(AUTH_URL).catch(() => { });
    });
}

export async function logoutFromAnilist(): Promise<void> {
    await clearToken();
}

const UPDATE_PROGRESS = `
    mutation ($mediaId: Int, $progress: Int, $status: MediaListStatus, $repeat: Int) {
        SaveMediaListEntry(mediaId: $mediaId, progress: $progress, status: $status, repeat: $repeat) {
            id progress status repeat
        }
    }`;


export const ANILIST_STATUS: Record<string, string> = {
    watching: "CURRENT",
    completed: "COMPLETED",
    rewatching: "REPEATING",
}

export const APP_STATUS: Record<string, string> = {
    "CURRENT": "watching",
    "COMPLETED": "completed",
    "REPEATING": "rewatching",
};

export async function updateProgress(anilistId: number, entry: AnilistProgressUpdate) {
    const status = ANILIST_STATUS[entry.status.toLowerCase()] ?? "CURRENT";
    await requestAniList(UPDATE_PROGRESS, {
        mediaId: anilistId,
        progress: entry.progress,
        status: status === 'COMPLETED' ? 'CURRENT' : status,
        repeat: entry.repeat,
    });
}

const LATEST_ACTIVITY = `
    query ($userId: Int) {
        Page(perPage: 1) {
            activities(userId: $userId, type: MEDIA_LIST, sort: ID_DESC) {
                ... on ListActivity { id status progress createdAt }
            }
        }
    }`;

export async function getLatestListActivity() {
    const userId = (await getAnilistUser())?.id;

    if (!userId) return null;

    const data = await requestAniList<AnilistActivityResponse>(LATEST_ACTIVITY, { userId });
    return data.Page.activities[0] ?? null;
}



const IMPORT_QUERY = `
query ($userId: Int!, $page: Int!, $withLists: Boolean!) {
  activities: Page(page: $page, perPage: 50) {
    pageInfo { hasNextPage }
    activities(userId: $userId, type: MEDIA_LIST, sort: ID_DESC) {
      ... on ListActivity {
        id 
        status 
        progress createdAt
        media { 
            id 
            title { romaji english } 
            coverImage { large }
        }
      }
    }
  }
  lists: MediaListCollection(userId: $userId, type: ANIME, perChunk: 500) @include(if: $withLists) {
    hasNextChunk
    lists { 
        entries { 
            id
            mediaId 
            score(format: POINT_100) 
            repeat
            notes 
            progress
            status
            updatedAt
            createdAt
        } 
    }
  }
}`;

const LISTS_QUERY = `
query ($userId: Int!, $chunk: Int!) {
  lists: MediaListCollection(userId: $userId, type: ANIME, perChunk: 500, chunk: $chunk) {
    hasNextChunk
    lists { 
        entries { 
            id
            mediaId 
            score(format: POINT_100) 
            repeat
            notes 
            progress
            status
            updatedAt
            createdAt
        } 
    }
  }
}`;

function toKind(status: string): string | null {
    const s = status.toLowerCase();
    if (s.includes("episode")) return "episodes-watched";
    if (s.includes("completed") || s.includes("rewatched")) return "series-completed";
    return null;
}
function parseProgress(progress: string, animeId: number): string {
    const [start, end] = progress.split("-").map((value) => parseInt(value.trim()));

    if (Number.isNaN(start)) return "[]";

    const episodeNumbers = Array.from({ length: (end || start) - start + 1 }, (_, i) => start + i);

    const episodes = getEpisodes(and(
        eq(Episode.type, "anime"),
        eq(Episode.mediaId, animeId),
        inArray(Episode.number, episodeNumbers)
    )).map((episode) => ({
        id: episode.id,
        number: episode.number,
        title: episode.title,
    }));

    return JSON.stringify(episodes.length > 0
        ? episodes
        : episodeNumbers.map((number) => ({ number }))
    );
}

async function importAndUpdateActivities(activities: AnilistActivity[]): Promise<number> {
    const handler = mediaHandlers["anime"];

    const remoteActivities = new Map(
        activities.sort((a, b) => a.createdAt - b.createdAt)
            .map((a) => [a.id, a] as const)
    );

    const localActivities = new Map(
        getActivities(and(
            eq(Activity.category, "anime"),
            isNotNull(Activity.anilistId)
        )).map((a) => [a.anilistId!, a] as const)
    );

    const activitiesToDelete = remoteActivities.size === 0
        ? []
        : [...localActivities.values()].filter((a) => !remoteActivities.has(a.anilistId!));


    const mediaIds = new Map<number, number>();
    let updated = 0;

    for (const activity of activities) {
        const kind = toKind(activity.status ?? "");
        const media = activity.media;
        const date = activity.createdAt ? new Date(activity.createdAt * 1000).toISOString() : null;

        if (!kind || !media || !date) continue;

        const title = media.title.romaji || media.title.english || "Unknown";

        let animeId = mediaIds.get(media.id);

        if (!animeId) {
            animeId = handler.findOrCreate(media.id, title, media.coverImage.large).media.id;
            mediaIds.set(media.id, animeId);
        }

        const episodes = kind === "episodes-watched"
            ? parseProgress(activity.progress ?? "", animeId)
            : null;

        const row = {
            mediaId: animeId,
            mediaApiId: media.id,
            kind: kind,
            category: "anime",
            title: title,
            timestamp: date,
            anilistId: activity.id,
            episodes: episodes,
        };

        const current = localActivities.get(activity.id);

        if (!current) {
            saveActivity(row);
            updated++;
        } else if (current.episodes !== row.episodes) {
            updateActivity(current.id, row);
            updated++;
        }
    }

    for (const activity of activitiesToDelete) {

        deleteActivity(activity.id);

        const remaining = getActivities(and(
            eq(Activity.mediaId, activity.mediaId),
            activity.mediaApiId ? eq(Activity.mediaApiId, activity.mediaApiId) : undefined,
        ));

        if (remaining.length === 0) {
            handler.onActivityDeleted(activity.mediaId, activity.mediaApiId);
        }

        updated++;
    }

    return updated;
}

async function importAndUpdateEntries(entries: Map<number, AnilistListEntry>): Promise<number> {
    const library = new Map(getAnimeList()
        .filter((anime) => anime.anilistId)
        .map((anime) => [anime.anilistId!, anime] as const)
    );

    let updated = 0;

    for (const [anilistId, entry] of entries) {
        const anime = library.get(anilistId);

        if (entry.mediaId === 195539) {
            console.log(entry)
        }

        if (anime) {
            if (entry.score === anime.rating
                && entry.repeat === anime.repeated
                && APP_STATUS[entry.status] === anime.status
                && entry.progress === anime.episodesWatched) continue;

            updateAnime(anime.id, {
                rating: entry.score,
                repeated: entry.repeat,
                status: entry.status ? APP_STATUS[entry.status] : anime.status,
                episodesWatched: entry.progress,
            });
        }

        if (entry.score) {
            const date = entry.updatedAt || entry.createdAt
                ? new Date((entry.updatedAt || entry.createdAt) * 1000).toISOString()
                : new Date().toISOString();

            const media = anime || getAnimeUnlisted(eq(AnimeUnlisted.anilistId, anilistId));

            if (!media) continue;

            const existingReview = getReview(and(
                eq(Review.mediaId, media.id),
                eq(Review.type, "anime")
            ));

            if (existingReview
                && existingReview.rating === entry.score
                && existingReview.review === entry.notes) continue;

            const review = saveReview({
                mediaId: media.id,
                mediaApiId: media.anilistId,
                type: "anime",
                rating: entry.score,
                review: entry.notes,
                date: date,
            })

            const lastActivity = getLastActivity(and(
                eq(Activity.mediaId, media.id),
                eq(Activity.kind, "series-completed"),
                eq(Activity.category, "anime")
            ));

            if (lastActivity) {
                updateActivity(lastActivity.id, { reviewId: review.id })
                updateReview(review.id, { anilistId: lastActivity.anilistId })
            }
        }

        if (!anime || !entry.score) continue;

        console.log(entry, anime?.title);

        updated++;
    }

    return updated;
}

export async function importDataFromAnilist(): Promise<AnilistImportResult> {
    const userId = (await getAnilistUser())?.id;

    if (!userId) throw new Error("No AniList user ID found. Please log in to AniList first.");

    const activities: AnilistActivity[] = [];
    const entries = new Map<number, AnilistListEntry>();
    const addLists = (payload?: AnilistImportResponse['lists']) =>
        payload?.lists.forEach((list) => list.entries.forEach((entry) => entries.set(entry.mediaId, entry)));

    let page = 1;
    let hasNextPage = true;
    let hasNextChunk = false;

    while (hasNextPage) {
        const data = await requestAniList<AnilistImportResponse>(IMPORT_QUERY, {
            userId: userId,
            page,
            withLists: page === 1
        });

        activities.push(...data.activities!.activities.filter((a) => a.id && a.media));

        if (data.lists) {
            addLists(data.lists);
            hasNextChunk = data.lists.hasNextChunk;
        }

        hasNextPage = data.activities!.pageInfo.hasNextPage;
        page++;
    }

    for (let chunk = 2; hasNextChunk; chunk++) {
        const more = await requestAniList<AnilistImportResponse>(LISTS_QUERY, {
            userId: userId,
            chunk
        });
        addLists(more.lists);
        hasNextChunk = more.lists!.hasNextChunk;
    }

    const importedActivities = await importAndUpdateActivities(activities);
    const importedEntries = await importAndUpdateEntries(entries);

    return { importedActivities, importedEntries };
}

const ENTRY_QUERY = `
  query GetMediaListEntry($id: Int!) {
    Media(id: $id, type: ANIME) {
      mediaListEntry {
        id
        mediaId
        status
        score(format: POINT_100)
        repeat
        progress
      }
    }
  }
`;

export async function getAnilistEntry(anilistId: number): Promise<AnilistListEntry | null> {
    if (!(await getAnilistToken())) return null;

    const data = await requestAniList<{ Media: { mediaListEntry: AnilistListEntry | null } | null; }>(ENTRY_QUERY, { id: anilistId });

    return data.Media?.mediaListEntry ?? null;
}

const UPDATE_REVIEW = `
mutation ($id: Int, $status: MediaListStatus, $scoreRaw: Int, $notes: String) {
  SaveMediaListEntry(mediaId: $id, status: $status, scoreRaw: $scoreRaw, notes: $notes) {
    id 
    status
    score(format: POINT_100) 
    notes
  }
}`;

export async function updateAnilistEntry(anilistId: number, score: number, notes: string): Promise<AnilistListEntry | null> {
    if (!(await getAnilistToken())) return null;

    console.log(`Updating AniList entry ${anilistId} with score ${score} and notes "${notes}"`);

    const data = await requestAniList<{ SaveMediaListEntry: AnilistListEntry | null; }>(UPDATE_REVIEW, { id: anilistId, status: 'COMPLETED', scoreRaw: score, notes });

    return data.SaveMediaListEntry;
}
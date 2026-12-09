import { app, BrowserWindow, safeStorage } from "electron";
import fs from "node:fs/promises";
import path from "node:path";
import { AnilistActivityResponse, AnilistUser, AnilistUserResponse } from "../../types/anilist";
import { requestAniList } from "./anilist-service";

const CLIENT_ID = "59009";
const REDIRECT_URI = "http://localhost/anilist-callback";
const AUTH_URL = `https://anilist.co/api/v2/oauth/authorize?client_id=${CLIENT_ID}&response_type=token`;

export const ANILIST_PARTITION = "persist:anilist";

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

const SAVE_ENTRY = `
    mutation ($mediaId: Int, $progress: Int, $status: MediaListStatus, $repeat: Int) {
        SaveMediaListEntry(mediaId: $mediaId, progress: $progress, status: $status, repeat: $repeat) {
            id progress status repeat
        }
    }`;


const ANILIST_STATUS: Record<string, string> = {
    watching: "CURRENT",
    completed: "COMPLETED",
    rewatching: "REPEATING",
}

export async function updateProgress(anilistId: number, entry: { progress: number; status: string; repeat: number }) {
    const status = ANILIST_STATUS[entry.status.toLowerCase()] ?? "CURRENT";
    await requestAniList(SAVE_ENTRY, {
        mediaId: anilistId,
        progress: entry.progress,
        status,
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

export async function getLatestListActivity(userId: number) {
    const data = await requestAniList<AnilistActivityResponse>(LATEST_ACTIVITY, { userId });
    return data.Page.activities[0] ?? null;
}

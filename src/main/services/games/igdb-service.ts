import { createRequestQueue, ensureDirectory, normalizeTitle } from "../../utils/common";
import path from "node:path";
import fs from "node:fs/promises";
import { app, safeStorage } from "electron";
import { getConfig } from "../config-service";
import { IGDBExtras, IGDBGameDetails, IGDBGameResult, IGDBGameSearch, IGDBPopularity, IGDBTimeToBeat } from "../../types/igdb";
import { writeSafeCache } from "../cache-service";

const queue = createRequestQueue({
    intervalMs: 0,
    onFailure: (error, delay, attempt, maxRetries) =>
        console.warn(`IGDB request failed; retrying in ${delay}ms (attempt ${attempt + 1}/${maxRetries}).`, error),
    onLimitReached: (response, delay, attempt, maxRetries) => {
        const rateLimited = response.status === 429;
        console.warn(`IGDB ${rateLimited ? "rate limit reached" : `server error ${response.status}`}; retrying in ${delay}ms (attempt ${attempt + 1}/${maxRetries}).`);
    },
});

const tokenPath = () => path.join(app.getPath("userData"), "config", "igdb-token.bin");
const expirationPath = () => path.join(app.getPath("userData"), "config", "igdb-token-expiration.txt");

async function saveToken(token: string, expiration: number): Promise<void> {
    ensureDirectory(path.dirname(tokenPath()));
    ensureDirectory(path.dirname(expirationPath()));
    const data = safeStorage.isEncryptionAvailable()
        ? safeStorage.encryptString(token)
        : Buffer.from(token, "utf8");
    await fs.writeFile(tokenPath(), data);
    await fs.writeFile(expirationPath(), expiration.toString(), "utf8");
}

export async function getIGDBToken(): Promise<string | null> {

    let expiration: number | null = null;
    try {
        const data = await fs.readFile(expirationPath(), "utf8");
        expiration = parseInt(data, 10);
    } catch {
        return null;
    }

    if (!expiration || Date.now() >= expiration) {
        return null;
    }

    try {
        const data = await fs.readFile(tokenPath());
        return safeStorage.isEncryptionAvailable() ? safeStorage.decryptString(data) : data.toString("utf8");
    } catch {
        return null;
    }
}

export async function requestIGDBToken(): Promise<string | null> {
    const igdbClientId = getConfig().igdbClientId;
    const igdbClientSecret = getConfig().igdbClientSecret;

    if (!igdbClientId || !igdbClientSecret) {
        console.error("IGDB client ID or secret is not set in the configuration.");
        return null;
    }

    try {
        const response = await fetch("https://id.twitch.tv/oauth2/token", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                client_id: igdbClientId,
                client_secret: igdbClientSecret,
                grant_type: "client_credentials",
            }),
        });

        if (!response.ok) {
            throw new Error(`Failed to request IGDB token: ${response.status} ${response.statusText}`);
        }

        const data = await response.json();
        if (data.access_token && data.expires_in) {
            await saveToken(data.access_token, data.expires_in);
        }
        return data.access_token || null;
    } catch (error) {
        console.error("Error requesting IGDB token:", error);
        return null;
    }
}

async function IGDBSerializedRequest<T>(url: string, body: string): Promise<T> {
    const igdbToken = await getIGDBToken() || await requestIGDBToken();
    const igdbClientId = getConfig().igdbClientId;

    if (!igdbToken || !igdbClientId) throw new Error("IGDB token or client ID is not available. Please check your configuration.");

    const response = await queue<T>(() =>
        fetch(url, {
            headers: {
                "Client-ID": igdbClientId,
                Authorization: `Bearer ${igdbToken}`,
            },
            method: "POST",
            body: body,
        })
    );

    return response;
}

async function IGDBRequest<T>(url: string, body?: string): Promise<T> {
    const igdbToken = await getIGDBToken() || await requestIGDBToken();
    const igdbClientId = getConfig().igdbClientId;

    if (!igdbToken || !igdbClientId) throw new Error("IGDB token or client ID is not available. Please check your configuration.");

    const response = await fetch(url, {
        headers: {
            "Client-ID": igdbClientId,
            Authorization: `Bearer ${igdbToken}`,
        },
        method: "POST",
        body: body,
    });

    if (!response.ok) throw new Error(`IGDB request failed (${response.status} ${response.statusText})`);

    const data = await response.json() as T;

    return data;
}

export async function searchGames(query: string): Promise<IGDBGameResult[]> {
    const url = new URL("https://api.igdb.com/v4/games");

    const results = await IGDBSerializedRequest<IGDBGameSearch>(
        url.toString(),
        `search "${query}"; fields id,name,summary,cover.image_id,first_release_date,involved_companies.company.name,involved_companies.developer; limit 10;`
    );

    return results;
}

export function pickBestMatch(title: string, candidates: IGDBGameResult[]): IGDBGameResult | null {
    if (candidates.length === 0) return null;
    const target = title.toLowerCase();
    const exact = candidates.find((candidate) =>
        [candidate.name].some((t) => t && normalizeTitle(t).toLowerCase() === target),
    );
    return (exact ?? candidates[0]);
}

export async function getGameInfo(igdbId: number): Promise<IGDBGameDetails> {
    const url = new URL("https://api.igdb.com/v4/games");

    const results = await IGDBSerializedRequest<IGDBGameDetails[]>(
        url.toString(),
        `where id = ${igdbId}; fields id,name,summary,first_release_date,cover.image_id,artworks.image_id,artworks.image_type.name,genres.name,platforms.name,external_games.uid,external_games.external_game_source.name,involved_companies.company.name,involved_companies.developer;`
    );


    await writeSafeCache<IGDBGameDetails>("games", String(igdbId), results[0]);


    return results[0];
}


export async function getTrendingGames(): Promise<IGDBGameResult[]> {
    const trendingUrl = new URL(`https://api.igdb.com/v4/popularity_primitives`);

    const trending = await IGDBSerializedRequest<IGDBPopularity[]>(
        trendingUrl.toString(),
        `fields game_id,value; where popularity_type = 9; sort value desc; limit 10;`
    );

    const ids = trending.map((item) => item.game_id).join(",");
    if (!ids) return [];

    const url = new URL(`https://api.igdb.com/v4/games`);

    const results = await IGDBRequest<IGDBGameSearch>(
        url.toString(),
        `fields id,name,summary,cover.image_id,first_release_date,involved_companies.company.name,involved_companies.developer; where id = (${ids});`
    );

    return results;
}

export async function getGameExtras(igdbId: number): Promise<IGDBExtras> {
    const url = new URL("https://api.igdb.com/v4/games");

    const results = await IGDBRequest<IGDBExtras[]>(
        url.toString(),
        `where id = ${igdbId}; fields similar_games.name,similar_games.cover.image_id,similar_games.first_release_date,similar_games.url,screenshots.image_id,rating,rating_count,aggregated_rating,aggregated_rating_count,total_rating,total_rating_count;`
    );

    if (results[0]) await writeSafeCache<IGDBExtras>("game-extras", String(igdbId), results[0]);


    return results[0];
}

export async function getGameTimeToBeat(igdbId: number): Promise<IGDBTimeToBeat> {
    const url = new URL("https://api.igdb.com/v4/game_time_to_beats");

    const results = await IGDBRequest<IGDBTimeToBeat[]>(
        url.toString(),
        `where game_id = ${igdbId}; fields game_id,hastily,normally,completely,count;`
    );

    if (results.length === 0) await writeSafeCache<IGDBTimeToBeat>("game-time", String(igdbId), results[0]);

    return results[0];
}
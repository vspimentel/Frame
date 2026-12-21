import { SteamGridImage, SteamGridImages, SteamGridResult, SteamGridSearch } from "../../types/steamgrid";
import { writeSafeCache } from "../cache-service";
import { getConfig } from "../config-service";

async function SteamGridRequest<T>(url: string): Promise<T> {
    const STEAM_GRID_KEY = getConfig().steamGridKey;

    if (!STEAM_GRID_KEY) throw new Error("Steam Grid key is not available. Please check your configuration.");

    const response = await fetch(url, {
        headers: {
            Authorization: `Bearer ${STEAM_GRID_KEY}`,
        },
    });

    if (!response.ok) throw new Error(`Steam Grid request failed (${response.status} ${response.statusText})`);

    const data = await response.json() as T;

    return data;
}

export async function searchSteamGridGames(query: string): Promise<SteamGridResult[]> {
    const url = new URL(`https://www.steamgriddb.com/api/v2/search/autocomplete/${query}`);

    const results = await SteamGridRequest<SteamGridSearch>(url.toString());

    return results.data;
}



export async function getGamesImages(type: string, steamId?: number, steamGridId?: number): Promise<SteamGridImage[]> {
    if (!steamId && !steamGridId) throw new Error("Either steamId or steamGridId must be provided.");

    let url: URL;

    if (steamId) {
        url = new URL(`https://www.steamgriddb.com/api/v2/${type}/steam/${steamId}`);
    } else {
        url = new URL(`https://www.steamgriddb.com/api/v2/${type}/game/${steamGridId}`);
    };

    if (type === "grids") {
        url.searchParams.append("dimensions", "600x900");
    } else if (type === "heroes") {
        url.searchParams.append("dimensions", "3840x1240,1920x620");
    }
    url.searchParams.append("types", "static");

    const images = await SteamGridRequest<SteamGridImages>(String(url));

    await writeSafeCache<SteamGridImages>("games-images", `${String(steamId || steamGridId)}-${type}`, images);

    return images.data;
}
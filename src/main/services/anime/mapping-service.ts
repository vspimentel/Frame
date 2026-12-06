import { AnimeMapping, AnimeRawMapping } from "../../types/anime";
import { readSafeCache, writeSafeCache } from "../cache-service";
import fs from "node:fs/promises";


const URL = 'https://raw.githubusercontent.com/Fribb/anime-lists/master/anime-list-full.json';
const INDEX = 'mapping-index.json';

async function buildIndex() {
    const response = await fetch(URL);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const mappings: AnimeRawMapping[] = await response.json();

    const index: Record<number, AnimeMapping> = {};
    for (const mapping of mappings) {
        if (mapping.anilist_id == null) continue;
        index[mapping.anilist_id] = {
            tmdbId: mapping.type === "MOVIE" ? mapping.themoviedb_id?.movie?.[0] ?? null : mapping.themoviedb_id?.tv ?? null,
            season: mapping.season?.tmdb ?? null,
            type: mapping.type ?? null,
        };
    }
    await writeSafeCache('anime-mapping', INDEX, index);
    return index;
}

let index: Record<number, AnimeMapping> | undefined = undefined;

export async function loadMapping(): Promise<Record<number, AnimeMapping> | undefined> {
    if (index) return index;

    index = await readSafeCache<Record<number, AnimeMapping>>('anime-mapping', INDEX);
    if (index) return index;

    try {
        index = await buildIndex();
    } catch (err) {
        try {
            index = JSON.parse(await fs.readFile(INDEX, 'utf-8'));
        } catch {
            throw err;
        }
    }
    return index;
}


export async function getAnimeMapping(anilistId: number): Promise<AnimeMapping | null> {
    const idx = await loadMapping();
    if (!idx) return null;
    return idx[anilistId] ?? null;
}
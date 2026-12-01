import { KitsuDetails, KitsuResult, KitsuSearch } from "../../types/kitsu";
import { createRequestQueue, normalizeTitle } from "../../utils/common";
import { writeSafeCache } from "../cache-service";

const queue = createRequestQueue({
    intervalMs: 0,
    onFailure: (error, delay, attempt, maxRetries) =>
        console.warn(`Kitsu request failed; retrying in ${delay}ms (attempt ${attempt + 1}/${maxRetries}).`, error),
    onLimitReached: (response, delay, attempt, maxRetries) => {
        const rateLimited = response.status === 429;
        console.warn(`Kitsu ${rateLimited ? "rate limit reached" : `server error ${response.status}`}; retrying in ${delay}ms (attempt ${attempt + 1}/${maxRetries}).`);
    },

});

let ALGOLIA_KEY: string | undefined;

async function getAlgoliaKey(): Promise<string> {
    if (ALGOLIA_KEY) return ALGOLIA_KEY;

    const url = new URL("https://kitsu.io/api/edge/algolia-keys");

    const results = await queue<{ media: { key: string } }>(() =>
        fetch(url)
    );

    ALGOLIA_KEY = results.media.key;

    return ALGOLIA_KEY;
}


export async function searchAnime(query: string): Promise<KitsuResult[]> {
    const url = new URL("https://AWQO5J657S-dsn.algolia.net/1/indexes/production_media/query");

    url.searchParams.append("filter[text]", query);

    const algoliaKey = await getAlgoliaKey();

    const results = await queue<KitsuSearch>(() =>
        fetch(url, {
            method: "POST",
            headers: {
                "X-Algolia-Application-Id": "AWQO5J657S",
                "X-Algolia-API-Key": algoliaKey,
                accept: "application/json",
            },
            body: JSON.stringify({
                params: `query=${query}&hitsPerPage=20&filters=kind:anime`
            })
        })
    );

    return results.hits;
}

export function pickBestMatch(title: string, candidates: KitsuResult[]): string | null {
    if (candidates.length === 0) return null;
    const target = normalizeTitle(title).toLowerCase();
    const exact = candidates.find((candidate) =>
        [candidate.titles.en_jp, candidate.titles.en, candidate.titles.en_us, ...candidate.abbreviatedTitles, candidate.canonicalTitle].some((t) => t && normalizeTitle(t).toLowerCase() === target),
    );
    return (exact ?? candidates[0]).id;
}


export async function getAnimeInfo(kitsuId: number, cacheKey: string): Promise<KitsuDetails> {
    const url = new URL(`https://kitsu.io/api/edge/anime/${kitsuId}`);

    url.searchParams.append("include", "animeProductions.producer,mappings,genres");

    const info = await queue<KitsuDetails>(() =>
        fetch(url)
    );

    await writeSafeCache<KitsuDetails>("anime", cacheKey, info);

    return info;
}

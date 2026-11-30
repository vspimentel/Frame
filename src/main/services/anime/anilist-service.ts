import { AnilistDetailsResponse, AnilistMedia, AnilistResponse, AnilistSearchResponse } from "../../types/anilist";
import { normalizeTitle, pathToCacheURL, wait } from "../../utils/common";
import { getCachedImage, getJsonCache, writeImageCache, writeJsonCache } from "../cache-service";

const ANILIST_REQUEST_INTERVAL_MS = 2_100;
const ANILIST_MAX_RETRIES = 5;

const SEARCH_BATCH_SIZE = 30;
const DETAILS_IDS_PER_REQUEST = 50;
const ANIME_PAGE_SIZE = 50;
type AnimeSearchResult = { id: number | null };

let requestQueue: Promise<void> = Promise.resolve();
let nextRequestAt = 0;

function retryDelay(response: Response | undefined, attempt: number): number {
    const retryAfter = response?.headers.get("retry-after");
    if (retryAfter) {
        const seconds = Number(retryAfter);
        if (Number.isFinite(seconds)) return Math.max(0, seconds * 1_000);

        const retryAt = Date.parse(retryAfter);
        if (Number.isFinite(retryAt)) return Math.max(0, retryAt - Date.now());
    }

    return Math.min(1_000 * 2 ** attempt, 30_000);
}

export async function requestAniList<T>(query: string, variables: Record<string, any>): Promise<T> {
    const request = requestQueue.then(async () => {
        for (let attempt = 0; ; attempt++) {
            const pause = Math.max(0, nextRequestAt - Date.now());
            if (pause) await wait(pause);
            nextRequestAt = Date.now() + ANILIST_REQUEST_INTERVAL_MS;

            let response: Response | undefined;
            let body: AnilistResponse<T> | undefined;
            try {
                response = await fetch("https://graphql.anilist.co", {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        Accept: "application/json",
                    },
                    body: JSON.stringify({ query, variables }),
                });
                body = await response.json() as AnilistResponse<T>;
            } catch (error) {
                if (attempt >= ANILIST_MAX_RETRIES) throw error;
                const delay = retryDelay(response, attempt);
                console.warn(`AniList request failed; retrying in ${delay}ms (attempt ${attempt + 1}/${ANILIST_MAX_RETRIES}).`, error);
                nextRequestAt = Math.max(nextRequestAt, Date.now() + delay);
                continue;
            }

            const rateLimited = response.status === 429 || body.errors?.some((error) => error.status === 429);

            const retryable = rateLimited || response.status >= 500;
            if (retryable && attempt < ANILIST_MAX_RETRIES) {
                const delay = retryDelay(response, attempt);
                console.warn(`AniList ${rateLimited ? "rate limit reached" : `server error ${response.status}`}; retrying in ${delay}ms (attempt ${attempt + 1}/${ANILIST_MAX_RETRIES}).`);
                nextRequestAt = Math.max(nextRequestAt, Date.now() + delay);
                continue;
            }

            if (!response.ok || body.errors?.length || !body.data) {
                const detail = body.errors?.map((error) => error.message).join("; ");
                throw new Error(
                    `AniList request failed (${response.status} ${response.statusText}): ${detail || "No response data returned"}`,
                );
            }

            return body.data;
        }
    });

    requestQueue = request.then(() => undefined, () => undefined);
    return request;
}

async function readCache<T>(dir: string, key: string): Promise<T | undefined> {
    try {
        return await getJsonCache<T>(dir, key);
    } catch (error) {
        console.warn(`Failed to read cache ${dir}/${key}:`, error);
        return undefined;
    }
}

async function writeCache<T>(dir: string, key: string, value: T): Promise<void> {
    try {
        await writeJsonCache<T>(dir, key, value);
    } catch (error) {
        console.warn(`Failed to write cache ${dir}/${key}:`, error);
    }
}

function pickBestMatch(title: string, candidates: AnilistMedia[]): number | null {
    if (candidates.length === 0) return null;
    const target = title.toLowerCase();
    const exact = candidates.find((candidate) =>
        [candidate.title?.romaji, candidate.title?.english].some((t) => t && normalizeTitle(t).toLowerCase() === target),
    );
    return (exact ?? candidates[0]).id;
}

export async function searchAnimeIds(folders: string[]): Promise<Map<string, number | null>> {
    const titles = new Map<string, string>();
    for (const folder of folders) {
        const key = normalizeTitle(folder);
        if (key && !titles.has(key)) titles.set(key, normalizeTitle(folder));
    }

    const resolved = new Map<string, number | null>();
    const missing: string[] = [];

    await Promise.all([...titles.keys()].map(async (key) => {
        const cached = await readCache<AnimeSearchResult>("anime-search", key);
        if (cached) resolved.set(key, cached.id);
        else missing.push(key);
    }));

    for (let i = 0; i < missing.length; i += SEARCH_BATCH_SIZE) {
        const batchKeys = missing.slice(i, i + SEARCH_BATCH_SIZE);
        const batchTitles = batchKeys.map((key) => titles.get(key)!);
        const variables = Object.fromEntries(batchTitles.map((title, index) => [`title${index}`, title]));

        try {
            console.log(`Searching AniList for ${batchTitles.length} titles (${i + 1}-${i + batchKeys.length} of ${missing.length})`);
            const result = await requestAniList<AnilistSearchResponse>(makeSearchQuery(batchTitles), variables);

            await Promise.all(batchKeys.map(async (key, index) => {
                const id = pickBestMatch(batchTitles[index], result[`s${index}`]?.media ?? []);
                resolved.set(key, id);
                await writeCache<AnimeSearchResult>("anime-search", key, { id });
            }));
        } catch (error) {
            console.error("Error searching AniList:", error);
        }
    }

    const result = new Map<string, number | null>();
    for (const folder of folders) {
        const key = normalizeTitle(folder);
        if (!key) result.set(folder, null);
        else if (resolved.has(key)) result.set(folder, resolved.get(key)!);
    }
    return result;
}

export async function getAnilistDetails(ids: number[]): Promise<Map<number, AnilistMedia>> {
    const uniqueIds = [...new Set(ids)];
    const details = new Map<number, AnilistMedia>();
    const missing: number[] = [];

    await Promise.all(uniqueIds.map(async (id) => {
        const cached = await readCache<AnilistMedia>("anime", String(id));
        if (cached) details.set(id, cached);
        else missing.push(id);
    }));

    for (let i = 0; i < missing.length; i += DETAILS_IDS_PER_REQUEST) {
        const batch = missing.slice(i, i + DETAILS_IDS_PER_REQUEST);

        try {
            console.log(`Requesting AniList details for ${batch.length} anime`);
            const result = await requestAniList<AnilistDetailsResponse>(makeDetailsQuery(batch), { ids: batch });
            const media = Object.values(result).flatMap((page) => page.media);

            await Promise.all(media.map(async (item) => {
                details.set(item.id, item);
                await writeCache<AnilistMedia>("anime", String(item.id), item);
            }));
        } catch (error) {
            console.error("Error getting AniList details:", error);
        }
    }

    return details;
}

export function makeSearchQuery(prompts: string[]): string {
    const parameters = prompts
        .map((_, index) => `$title${index}: String!`)
        .join("\n");

    const queries = prompts
        .map((_, index) => `
      s${index}: Page(perPage: 3) {
        media(search: $title${index}, type: ANIME) {
          id
          title { romaji english }
          seasonYear
          format
        }
      }
    `)
        .join("\n");

    return `
    query BatchSearch(
      ${parameters}
    ) {
      ${queries}
    }
  `;
}

export function makeDetailsQuery(ids: number[]): string {
    const uniqueIds = [...new Set(ids)];

    const pageCount = Math.ceil(uniqueIds.length / ANIME_PAGE_SIZE);

    const pages = Array.from({ length: pageCount }, (_, index) => {
        const pageNumber = index + 1;
        return `
            page${pageNumber}: Page(
                page: ${pageNumber},
                perPage: ${ANIME_PAGE_SIZE}
            ) {
                media(id_in: $ids, type: ANIME) {
                    id
                    title {
                        romaji
                        native
                    }
                    format
                    season
                    seasonYear
                    episodes
                    genres
                    description(asHtml: false)
                    coverImage {
                        extraLarge
                    }
                    bannerImage
                    duration
                    studios(isMain: true) {
                        nodes {
                            name
                        }
                    }
                }
            }`;
    });

    return `
        query AnimeDetailsBatch($ids: [Int!]!) {
            ${pages.join("\n")}
        }`;
}


export async function getAnilistImage(imageUrl: string): Promise<{ path: string, filename: string }> {

    const imagePath = imageUrl.split("/").pop() || "";
    let image = await getCachedImage("anime", imageUrl);

    if (!image) {
        const response = await fetch(imageUrl);

        if (!response.ok) {
            throw new Error(`Image request failed (${response.status} ${response.statusText})`);
        }

        const imageData = await response.arrayBuffer();

        try {
            image = await writeImageCache("anime", imageUrl, imageData);
        } catch (error) {
            console.warn(`Failed to cache image ${imageUrl}:`, error);
        }
    }

    return image ? { path: pathToCacheURL(image), filename: imagePath } : { path: imageUrl, filename: imagePath };
}
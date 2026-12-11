import { AnilistDetailsResponse, AnilistExtrasResponse, AnilistMedia, AnilistResponse, AnilistSearchResponse, AnimeExtras } from "../../types/anilist";
import { createRequestQueue, normalizeTitle } from "../../utils/common";
import { readSafeCache, writeSafeCache } from "../cache-service";
import { getAnilistToken, logoutFromAnilist } from "./anilist-auth-service";

const SEARCH_BATCH_SIZE = 30;
const DETAILS_IDS_PER_REQUEST = 50;
const ANIME_PAGE_SIZE = 50;
type AnimeSearchResult = { id: number | null };

const queue = createRequestQueue({
    intervalMs: 500,
    onFailure: (error, delay, attempt, maxRetries) => {
        console.warn(`AniList request failed; retrying in ${delay}ms (attempt ${attempt + 1}/${maxRetries}).`, error)
    },
    onLimitReached: (response, delay, attempt, maxRetries) => {
        const rateLimited = response.status === 429;
        console.warn(`AniList ${rateLimited ? "rate limit reached" : `server error ${response.status}`}; retrying in ${delay}ms (attempt ${attempt + 1}/${maxRetries}).`);
    },
    onError: async (response, body) => {
        if (response.status === 401) {
            await logoutFromAnilist();
            throw new Error(`AniList request failed (${response.status} ${response.statusText}): Unauthorized. Token may have expired or been revoked.`);
        }
        const detail = (body as AnilistResponse<unknown> | undefined)?.errors?.map((error) => error.message).join("; ");
        console.error(`AniList request failed (${response.status} ${response.statusText}): ${detail || "No response data returned"}`);
        return new Error(`AniList request failed (${response.status} ${response.statusText}): ${detail || "No response data returned"}`);

    },
});

export async function requestAniList<T>(query: string, variables?: Record<string, any>): Promise<T> {
    const token = await getAnilistToken();

    const body = await queue<AnilistResponse<T>>(() =>
        fetch("https://graphql.anilist.co", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Accept: "application/json",
                ...(token ? { Authorization: `Bearer ${token}` } : {}),
            },
            body: JSON.stringify({ query, variables }),
        }),
    );

    if (!body.data) throw new Error("AniList request failed: No response data returned");
    return body.data;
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
        const cached = await readSafeCache<AnimeSearchResult>("anime-search", key);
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
                await writeSafeCache<AnimeSearchResult>("anime-search", key, { id });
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

export async function searchAnime(query: string): Promise<AnilistMedia[]> {
    const variables = { title0: query };
    const graphQuery = makeSearchQuery([query]);

    const result = await requestAniList<AnilistSearchResponse>(graphQuery, variables);

    return result.s0?.media ?? [];
}

export async function getAnilistDetails(ids: number[]): Promise<Map<number, AnilistMedia>> {
    const uniqueIds = [...new Set(ids)];
    const details = new Map<number, AnilistMedia>();
    const missing: number[] = [];

    await Promise.all(uniqueIds.map(async (id) => {
        const cached = await readSafeCache<AnilistMedia>("anime", String(id));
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
                await writeSafeCache<AnilistMedia>("anime", String(item.id), item);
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
                    description(asHtml: false)
                    format
                    coverImage {
                        extraLarge
                    }
                }
            }
        `).join("\n");

    return `
        query BatchSearch(
            ${parameters}
        ) {
            ${queries}
        }`;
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

const PER_PAGE = 25;
const MAX_PAGES: Record<string, number> = { characters: 4, staff: 2, reviews: 1, recommendations: 1 };

const SECTION_QUERIES: Record<string, string> = {
    characters: `characters(sort: [ROLE, RELEVANCE, ID], page: $charactersPage, perPage: ${PER_PAGE}) {
        pageInfo { hasNextPage }
        edges { 
            role 
            node { 
                id 
                name { full } 
                image { medium } 
            }
            voiceActors(language: JAPANESE) { 
                id 
                name { full } 
                image { medium } 
            }
         }
    }`,
    staff: `staff(sort: RELEVANCE, page: $staffPage, perPage: ${PER_PAGE}) {
        pageInfo { hasNextPage }
        edges { 
            role 
            node { 
                id 
                name { full } 
                image { medium } 
            } 
        } 
    }`,
    reviews: `reviews(sort: RATING_DESC, page: $reviewsPage, perPage: ${PER_PAGE}) {
        pageInfo { hasNextPage }
        nodes { 
            id 
            summary 
            score 
            user { 
                name 
                avatar { medium } 
            } 
        }
    }`,
    recommendations: `recommendations(sort: RATING_DESC, page: $recommendationsPage, perPage: ${PER_PAGE}) {
        pageInfo { hasNextPage }
        nodes { 
            mediaRecommendation { 
                id 
                title { 
                    romaji 
                    english 
                } 
                coverImage { extraLarge } 
                seasonYear 
            } 
        }
    }`,
};


const buildQuery = (sections: string[]) => `
    query ($id: Int!, ${sections.map((s) => `$${s}Page: Int`).join(", ")}) {
        Media(id: $id, type: ANIME) { ${sections.map((s) => SECTION_QUERIES[s]).join("\n")} }
    }`;


async function fetchExtras(anilistId: number): Promise<AnimeExtras> {
    const extras: AnimeExtras = { characters: [], staff: [], reviews: [], recommendations: [] };
    let pending = ["characters", "staff", "reviews", "recommendations"];

    for (let page = 1; pending.length > 0; page++) {
        const variables = { id: anilistId, ...Object.fromEntries(pending.map((s) => [`${s}Page`, page])) };
        const data = await requestAniList<AnilistExtrasResponse>(buildQuery(pending), variables);

        pending = pending.filter((section) => {
            const connection = data.Media[section];
            (extras[section as keyof AnimeExtras] as unknown[]).push(...(connection.edges ?? connection.nodes ?? []));
            return connection.pageInfo.hasNextPage && page < MAX_PAGES[section];
        });
    }

    extras.recommendations = extras.recommendations.filter((r) => r.mediaRecommendation);
    return extras;
}

export async function getAnimeExtras(anilistId: number): Promise<AnimeExtras | null> {
    if (!anilistId || Number.isNaN(anilistId)) return null;

    const cached = await readSafeCache<AnimeExtras>("anime-extras", String(anilistId));
    if (cached) return cached;

    let request = fetchExtras(anilistId)
        .then(async (extras) => { await writeSafeCache("anime-extras", String(anilistId), extras); return extras; })

    return request;
}

const TRENDING_QUERY = `query {
    trending: Page(page: 1, perPage: 10) {
        media(type: ANIME, sort: [TRENDING_DESC]) {
            id
            title { romaji english }
            seasonYear
            description(asHtml: false)
            format
            coverImage { extraLarge }
        }
    }
}`;


export async function getTrendingAnime() {
    const result = await requestAniList<AnilistSearchResponse>(TRENDING_QUERY, {});
    return result.trending.media ?? [];
}
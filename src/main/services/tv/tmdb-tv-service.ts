import { FormattedTMDBImage, TMDBEpisodeGroupDetails, TMDBEpisodeGroups, TMDBImage, TMDBImages, TMDBReviews, TMDBSeasonDetails, TMDBTrendingTvShows, TMDBTvShowCredits, TMDBTvShowDetails, TMDBTvShowResult, TMDBTvShowSearch } from "../../types/tmdb";
import { createRequestQueue, normalizeTitle } from "../../utils/common";
import { writeSafeCache } from "../cache-service";
import { getConfig } from "../config-service";

const queue = createRequestQueue({
    intervalMs: 0,
    onFailure: (error, delay, attempt, maxRetries) =>
        console.warn(`TMDB request failed; retrying in ${delay}ms (attempt ${attempt + 1}/${maxRetries}).`, error),
    onLimitReached: (response, delay, attempt, maxRetries) => {
        const rateLimited = response.status === 429;
        console.warn(`TMDB ${rateLimited ? "rate limit reached" : `server error ${response.status}`}; retrying in ${delay}ms (attempt ${attempt + 1}/${maxRetries}).`);
    },

});

async function TMDBSerializedRequest<T>(url: string): Promise<T> {
    const TMDB_API_KEY = getConfig().tmdbApiKey;

    if (!TMDB_API_KEY) throw new Error("TMDB API key is not set in the configuration.");

    const response = await queue<T>(() =>
        fetch(url, {
            headers: {
                accept: "application/json",
                Authorization: `Bearer ${TMDB_API_KEY}`,
            },
        })
    );

    return response;
}

async function TMDBRequest<T>(url: string): Promise<T> {
    const TMDB_API_KEY = getConfig().tmdbApiKey;

    if (!TMDB_API_KEY) throw new Error("TMDB API key is not set in the configuration.");

    const response = await fetch(url, {
        headers: {
            accept: "application/json",
            Authorization: `Bearer ${TMDB_API_KEY}`,
        },
    });

    if (!response.ok) throw new Error(`TMDB request failed (${response.status} ${response.statusText})`);

    const data = await response.json() as T;

    return data;
}

export async function searchTvShows(query: string, year: number | undefined = undefined): Promise<TMDBTvShowResult[]> {
    const url = new URL("https://api.themoviedb.org/3/search/tv");

    url.searchParams.append("query", query);
    url.searchParams.append("language", "en-US");
    url.searchParams.append("include_adult", "false");
    url.searchParams.append("page", "1");

    if (year) url.searchParams.append("year", String(year));

    const results = await TMDBSerializedRequest<TMDBTvShowSearch>(String(url));

    return results.results;
}

export function pickBestMatch(title: string, candidates: TMDBTvShowResult[]): TMDBTvShowResult | null {
    if (candidates.length === 0) return null;
    const target = title.toLowerCase();
    const exact = candidates.find((candidate) =>
        [candidate.name].some((t) => t && normalizeTitle(t).toLowerCase() === target),
    );
    return (exact ?? candidates[0]);
}

export async function getTvShowImages(tmdbId: number): Promise<TMDBImages> {
    const url = new URL(`https://api.themoviedb.org/3/tv/${tmdbId}/images`);

    const images = await TMDBRequest<TMDBImages>(String(url));

    await writeSafeCache<TMDBImages>("tv-shows-images", String(tmdbId), images);

    return images;
}


export function formatTvShowImages(images: TMDBImage[], type: "poster" | "backdrop"): FormattedTMDBImage[] {
    return images.map((image) => ({
        file: image.file_path,
        language: image.iso_639_1,
        width: image.width,
        height: image.height,
        type: type
    }));
}


export async function getTVShowInfo(tmdbId: number): Promise<TMDBTvShowDetails> {
    const url = `https://api.themoviedb.org/3/tv/${tmdbId}`;

    const info = await TMDBSerializedRequest<TMDBTvShowDetails>(url);

    await writeSafeCache<TMDBTvShowDetails>("tv-shows", String(tmdbId), info);

    return info;
}

export async function getTvShowReviews(tmdbId: number): Promise<TMDBReviews> {
    const url = `https://api.themoviedb.org/3/tv/${tmdbId}/reviews`;

    const result = await TMDBRequest<TMDBReviews>(url);

    await writeSafeCache<TMDBReviews>("tv-show-reviews", String(tmdbId), result);

    return result;
}

export async function getTvShowCredits(tmdbId: number): Promise<TMDBTvShowCredits> {
    const url = `https://api.themoviedb.org/3/tv/${tmdbId}/aggregate_credits`;

    const result = await TMDBRequest<TMDBTvShowCredits>(url);

    await writeSafeCache<TMDBTvShowCredits>("tv-show-credits", String(tmdbId), result);

    return result;
}

export async function getSimilarTvShows(tmdbId: number): Promise<TMDBTvShowSearch> {
    const url = `https://api.themoviedb.org/3/tv/${tmdbId}/recommendations`;

    const result = await TMDBRequest<TMDBTvShowSearch>(url);

    await writeSafeCache<TMDBTvShowSearch>("tv-show-recommendations", String(tmdbId), result);

    return result;
}

export async function getTvShowSeason(tmdbId: number, seasonNumber: number): Promise<TMDBSeasonDetails> {
    const url = `https://api.themoviedb.org/3/tv/${tmdbId}/season/${seasonNumber}`;

    const season = await TMDBSerializedRequest<TMDBSeasonDetails>(url);

    await writeSafeCache<TMDBSeasonDetails>("tv-shows-seasons", `${tmdbId}-${seasonNumber}`, season);

    return season;
}


export async function getTvShowEpisodeGroups(tmdbId: number): Promise<TMDBEpisodeGroups> {
    const url = `https://api.themoviedb.org/3/tv/${tmdbId}/episode_groups`;

    const groups = await TMDBRequest<TMDBEpisodeGroups>(url);

    await writeSafeCache<TMDBEpisodeGroups>("tv-shows-episode-groups", String(tmdbId), groups);

    return groups;
}

export async function getTvShowEpisodeGroup(groupId: number): Promise<TMDBEpisodeGroupDetails> {
    const url = `https://api.themoviedb.org/3/tv/episode_group/${groupId}`;

    const group = await TMDBRequest<TMDBEpisodeGroupDetails>(url);

    await writeSafeCache<TMDBEpisodeGroupDetails>("tv-shows-episode-group", String(groupId), group);

    return group;
}

export async function getTrendingTvShows(): Promise<TMDBTvShowResult[]> {
    const url = `https://api.themoviedb.org/3/trending/tv/week`;

    const trending = await TMDBRequest<TMDBTrendingTvShows>(url);

    return trending.results;
}





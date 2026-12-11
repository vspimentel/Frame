import { FormattedTMDBImage, TMDBCredits, TMDBExternalSearch, TMDBImage, TMDBImages, TMDBMovieDetails, TMDBMovieResult, TMDBMovieSearch, TMDBReview, TMDBReviews, TMDBSimilarMovies, TMDBTrendingMovies, TMDBTvShowResult } from "../../types/tmdb";
import { createRequestQueue, normalizeTitle, } from "../../utils/common";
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

    if (!response.ok) {
        throw new Error(`TMDB request failed (${response.status} ${response.statusText})`);
    }

    const data = await response.json() as T;

    return data;
}

export async function searchMovies(query: string, year: number | undefined = undefined): Promise<TMDBMovieResult[]> {
    const url = new URL("https://api.themoviedb.org/3/search/movie");

    url.searchParams.append("query", query);
    url.searchParams.append("language", "en-US");
    url.searchParams.append("include_adult", "false");
    url.searchParams.append("page", "1");

    if (year) url.searchParams.append("year", String(year));

    const results = await TMDBSerializedRequest<TMDBMovieSearch>(url.toString());

    return results.results;
}

export function pickBestMatch(title: string, candidates: TMDBMovieResult[]): TMDBMovieResult | null {
    if (candidates.length === 0) return null;
    const target = title.toLowerCase();
    const exact = candidates.find((candidate) =>
        [candidate.title].some((t) => t && normalizeTitle(t).toLowerCase() === target),
    );
    return (exact ?? candidates[0]);
}

export async function getMovieImages(tmdbId: number): Promise<TMDBImages> {
    const url = new URL(`https://api.themoviedb.org/3/movie/${tmdbId}/images`);

    const images = await TMDBRequest<TMDBImages>(String(url));

    await writeSafeCache<TMDBImages>("movies-images", String(tmdbId), images);

    return images;
}

export function formatMovieImages(images: TMDBImage[], type: "poster" | "backdrop"): FormattedTMDBImage[] {
    return images.map((image) => ({
        file: image.file_path,
        language: image.iso_639_1,
        width: image.width,
        height: image.height,
        type: type
    }));
}

export async function getMovieInfo(tmdbId: number): Promise<TMDBMovieDetails> {
    const url = `https://api.themoviedb.org/3/movie/${tmdbId}`;

    const info = await TMDBSerializedRequest<TMDBMovieDetails>(url);

    await writeSafeCache<TMDBMovieDetails>("movies", String(tmdbId), info);

    return info;
}

export async function getMovieReviews(tmdbId: number): Promise<TMDBReviews> {
    const url = `https://api.themoviedb.org/3/movie/${tmdbId}/reviews`;

    const results = await TMDBRequest<TMDBReviews>(url);

    await writeSafeCache<TMDBReviews>("movie-reviews", String(tmdbId), results);

    return results;
}

export async function getMovieCredits(tmdbId: number): Promise<TMDBCredits> {
    const url = `https://api.themoviedb.org/3/movie/${tmdbId}/credits`;

    const credits = await TMDBRequest<TMDBCredits>(url);

    await writeSafeCache<TMDBCredits>("movie-credits", String(tmdbId), credits);

    return credits
}

export async function getSimilarMovies(tmdbId: number): Promise<TMDBSimilarMovies> {
    const url = `https://api.themoviedb.org/3/movie/${tmdbId}/recommendations`;

    const similar = await TMDBRequest<TMDBSimilarMovies>(url);

    await writeSafeCache<TMDBSimilarMovies>("movie-similar", String(tmdbId), similar);

    return similar;
}

export async function getTrendingMovies(): Promise<TMDBMovieResult[]> {
    const url = `https://api.themoviedb.org/3/trending/movie/week`;

    const trending = await TMDBRequest<TMDBTrendingMovies>(url);

    return trending.results;
}

export async function findByExternalId(externalId: number, source: string): Promise<TMDBMovieResult | TMDBTvShowResult | null> {
    const url = `https://api.themoviedb.org/3/find/${externalId}?external_source=${source}`;

    const results = await TMDBSerializedRequest<TMDBExternalSearch>(url);

    for (const key in results) {
        if (results[key].length > 0) {
            return results[key][0];
        }
    }

    return null;
}

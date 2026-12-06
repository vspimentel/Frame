import { FormattedTMDBImage, TMDBCredits, TMDBExternalSearch, TMDBImage, TMDBImages, TMDBMovieDetails, TMDBMovieResult, TMDBMovieSearch, TMDBReview, TMDBReviews, TMDBSimilarMovies, TMDBTrendingMovies, TMDBTvShowResult } from "../../types/tmdb";
import { createRequestQueue, normalizeTitle, } from "../../utils/common";
import { writeSafeCache } from "../cache-service";
import { getConfig } from "../config-service";

const config = getConfig();

const TMDB_API_KEY = config.tmdbApiKey;

const queue = createRequestQueue({
    intervalMs: 0,
    onFailure: (error, delay, attempt, maxRetries) =>
        console.warn(`TMDB request failed; retrying in ${delay}ms (attempt ${attempt + 1}/${maxRetries}).`, error),
    onLimitReached: (response, delay, attempt, maxRetries) => {
        const rateLimited = response.status === 429;
        console.warn(`TMDB ${rateLimited ? "rate limit reached" : `server error ${response.status}`}; retrying in ${delay}ms (attempt ${attempt + 1}/${maxRetries}).`);
    },

});

export async function searchMovies(query: string, year: number | undefined = undefined): Promise<TMDBMovieResult[]> {
    const url = new URL("https://api.themoviedb.org/3/search/movie");

    url.searchParams.append("query", query);
    url.searchParams.append("language", "en-US");
    url.searchParams.append("include_adult", "false");
    url.searchParams.append("page", "1");

    if (year) {
        url.searchParams.append("year", year.toString());
    }

    const results = await queue<TMDBMovieSearch>(() =>
        fetch(url, {
            headers: {
                accept: "application/json",
                Authorization: `Bearer ${TMDB_API_KEY}`,
            },
        })
    );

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

    const response = await fetch(url,
        {
            headers: {
                accept: "application/json",
                Authorization: `Bearer ${TMDB_API_KEY}`,
            },
        },
    );

    if (!response.ok) {
        throw new Error(`TMDB request failed (${response.status} ${response.statusText})`);
    }

    const images = await response.json() as TMDBImages;

    await writeSafeCache<TMDBImages>("movies-images", tmdbId.toString(), images);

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

export async function getMovieInfo(tmdbId: number, cacheKey: string): Promise<TMDBMovieDetails> {
    const url = `https://api.themoviedb.org/3/movie/${tmdbId}`;

    const info = await queue<TMDBMovieDetails>(() =>
        fetch(url, {
            headers: {
                accept: "application/json",
                Authorization: `Bearer ${TMDB_API_KEY}`,
            },
        })
    );

    await writeSafeCache<TMDBMovieDetails>("movies", cacheKey, info);

    return info;
}

export async function getMovieReviews(tmdbId: number, cacheKey: string): Promise<TMDBReviews> {
    const url = `https://api.themoviedb.org/3/movie/${tmdbId}/reviews`;

    const response = await fetch(url, {
        headers: {
            accept: "application/json",
            Authorization: `Bearer ${TMDB_API_KEY}`,
        },
    });

    if (!response.ok) {
        throw new Error(`TMDB request failed (${response.status} ${response.statusText})`);
    }

    const results = await response.json() as TMDBReviews;

    await writeSafeCache<TMDBReviews>("movie-reviews", cacheKey, results);

    return results;
}

export async function getMovieCredits(tmdbId: number, cacheKey: string): Promise<TMDBCredits> {
    const url = `https://api.themoviedb.org/3/movie/${tmdbId}/credits`;

    const response = await fetch(url, {
        headers: {
            accept: "application/json",
            Authorization: `Bearer ${TMDB_API_KEY}`,
        },
    });

    if (!response.ok) {
        throw new Error(`TMDB request failed (${response.status} ${response.statusText})`);
    }

    const credits = await response.json() as TMDBCredits;

    await writeSafeCache<TMDBCredits>("movie-credits", cacheKey, credits);

    return credits
}

export async function getSimilarMovies(tmdbId: number, cacheKey: string): Promise<TMDBSimilarMovies> {
    const url = `https://api.themoviedb.org/3/movie/${tmdbId}/recommendations`;

    const response = await fetch(url, {
        headers: {
            accept: "application/json",
            Authorization: `Bearer ${TMDB_API_KEY}`,
        },
    });

    if (!response.ok) {
        throw new Error(`TMDB request failed (${response.status} ${response.statusText})`);
    }

    const similar = await response.json() as TMDBSimilarMovies;

    await writeSafeCache<TMDBSimilarMovies>("movie-similar", cacheKey, similar);

    return similar;
}

export async function getTrendingMovies(): Promise<TMDBMovieResult[]> {
    const url = `https://api.themoviedb.org/3/trending/movie/week`;

    const response = await fetch(url, {
        headers: {
            accept: "application/json",
            Authorization: `Bearer ${TMDB_API_KEY}`,
        },
    });

    if (!response.ok) {
        throw new Error(`TMDB request failed (${response.status} ${response.statusText})`);
    }

    const trending = await response.json() as TMDBTrendingMovies;

    return trending.results;
}

export async function findByExternalId(externalId: number, source: string): Promise<TMDBMovieResult | TMDBTvShowResult | null> {
    const url = `https://api.themoviedb.org/3/find/${externalId}?external_source=${source}`;

    const results = await queue<TMDBExternalSearch>(() =>
        fetch(url, {
            headers: {
                accept: "application/json",
                Authorization: `Bearer ${TMDB_API_KEY}`,
            },
        })
    );

    for (const key in results) {
        if (results[key].length > 0) {
            return results[key][0];
        }
    }

    return null;
}

import console, { info } from "console";
import { MovieImage } from "../../types/movies";
import { TMDBCredits, TMDBDetails, TMDBImage, TMDBMovieImages, TMDBResult, TMDBReview, TMDBReviews, TMDBSearch, TMDBSimilarMovies, TMDBTrendingMovies } from "../../types/tmdb";
import { pathToCacheURL } from "../../utils/common";
import { getImageCache, writeImageCache, writeSafeCache } from "../cache-service";
import { getConfig } from "../config-service";

const config = getConfig();

const TMDB_API_KEY = config.tmdbApiKey;

export async function searchMovies(query: string, year: number | undefined = undefined): Promise<TMDBResult[]> {
    const url = new URL("https://api.themoviedb.org/3/search/movie");

    url.searchParams.append("query", query);
    url.searchParams.append("language", "en-US");
    url.searchParams.append("include_adult", "false");
    url.searchParams.append("page", "1");

    if (year) {
        url.searchParams.append("year", year.toString());
    }

    const response = await fetch(url, {
        headers: {
            accept: "application/json",
            Authorization: `Bearer ${TMDB_API_KEY}`,
        },
    });

    if (!response.ok) {
        throw new Error(`TMDB request failed (${response.status} ${response.statusText})`);
    }

    const results: TMDBSearch = await response.json();

    return results.results;
}

export async function getMovieImages(tmdbId: number): Promise<TMDBMovieImages> {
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

    const images = await response.json() as TMDBMovieImages;

    await writeSafeCache<TMDBMovieImages>("movies-images", tmdbId.toString(), images);

    return images;
}

export function formatMovieImages(images: TMDBImage[], type: "poster" | "backdrop"): MovieImage[] {
    return images.map((image) => ({
        file: image.file_path,
        language: image.iso_639_1,
        width: image.width,
        height: image.height,
        type: type
    }));
}

export async function getMovieInfo(tmdbId: number, cacheKey: string): Promise<TMDBDetails> {
    const url = `https://api.themoviedb.org/3/movie/${tmdbId}`;

    const response = await fetch(url, {
        headers: {
            accept: "application/json",
            Authorization: `Bearer ${TMDB_API_KEY}`,
        },
    });

    if (!response.ok) {
        throw new Error(
            `TMDB request failed (${response.status} ${response.statusText})`
        );
    }

    const info = await response.json() as TMDBDetails;

    await writeSafeCache<TMDBDetails>("movies", cacheKey, info);

    return info;
}

export async function getMovieReviews(tmdbId: number, cacheKey: string): Promise<TMDBReview[]> {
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

    return results.results;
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

export async function getSimilarMovies(tmdbId: number, cacheKey: string): Promise<TMDBResult[]> {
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

    return similar.results;
}

export async function getTrendingMovies(): Promise<TMDBResult[]> {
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

export async function getTMDBImage(imagePath: string): Promise<{ path: string, filename: string }> {
    const imageUrl = `https://image.tmdb.org/t/p/original${imagePath}`;

    let image = await getImageCache("movies", imageUrl);

    if (!image) {
        const response = await fetch(imageUrl);

        if (!response.ok) {
            throw new Error(`Image request failed (${response.status} ${response.statusText})`);
        }

        const imageData = await response.arrayBuffer();

        try {
            image = await writeImageCache("movies", imageUrl, imageData);
        } catch (error) {
            console.warn(`Failed to cache image ${imageUrl}:`, error);
        }
    }

    return image ? { path: pathToCacheURL(image), filename: imagePath } : { path: imageUrl, filename: imagePath };
}
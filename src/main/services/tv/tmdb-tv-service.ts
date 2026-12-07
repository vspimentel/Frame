import { FormattedTMDBImage, TMDBEpisode, TMDBEpisodeGroupDetails, TMDBEpisodeGroups, TMDBImage, TMDBImages, TMDBMovieDetails, TMDBSeason, TMDBSeasonDetails, TMDBTvShowDetails, TMDBTvShowResult, TMDBTvShowSearch } from "../../types/tmdb";
import { createRequestQueue, normalizeTitle } from "../../utils/common";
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

export async function searchTvShows(query: string, year: number | undefined = undefined): Promise<TMDBTvShowResult[]> {
    const url = new URL("https://api.themoviedb.org/3/search/tv");

    url.searchParams.append("query", query);
    url.searchParams.append("language", "en-US");
    url.searchParams.append("include_adult", "false");
    url.searchParams.append("page", "1");

    if (year) {
        url.searchParams.append("year", year.toString());
    }

    const results = await queue<TMDBTvShowSearch>(() =>
        fetch(url, {
            headers: {
                accept: "application/json",
                Authorization: `Bearer ${TMDB_API_KEY}`,
            },
        })
    );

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

export async function getTvShowsImages(tmdbId: number): Promise<TMDBImages> {
    const url = new URL(`https://api.themoviedb.org/3/tv/${tmdbId}/images`);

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

    if (!images) {
        throw new Error(`TMDB request failed (${tmdbId}): No response data returned`);
    }

    await writeSafeCache<TMDBImages>("movies-images", tmdbId.toString(), images);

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


export async function getTVShowInfo(tmdbId: number, cacheKey: string): Promise<TMDBTvShowDetails> {
    const url = `https://api.themoviedb.org/3/tv/${tmdbId}`;

    const info = await queue<TMDBTvShowDetails>(() =>
        fetch(url, {
            headers: {
                accept: "application/json",
                Authorization: `Bearer ${TMDB_API_KEY}`,
            },
        })
    );

    await writeSafeCache<TMDBTvShowDetails>("tv-shows", cacheKey, info);

    return info;
}

export async function getTvShowSeason(tmdbId: number, seasonNumber: number, cacheKey: string): Promise<TMDBSeasonDetails> {
    const url = `https://api.themoviedb.org/3/tv/${tmdbId}/season/${seasonNumber}`;

    const season = await queue<TMDBSeasonDetails>(() =>
        fetch(url, {
            headers: {
                accept: "application/json",
                Authorization: `Bearer ${TMDB_API_KEY}`,
            },
        })
    );

    await writeSafeCache<TMDBSeasonDetails>("tv-shows-seasons", cacheKey, season);

    return season;
}


export async function getTvShowEpisodeGroups(tmdbId: number, cacheKey: string): Promise<TMDBEpisodeGroups> {
    const url = `https://api.themoviedb.org/3/tv/${tmdbId}/episode_groups`;

    const groups = await queue<TMDBEpisodeGroups>(() =>
        fetch(url, {
            headers: {
                accept: "application/json",
                Authorization: `Bearer ${TMDB_API_KEY}`,
            },
        })
    );

    await writeSafeCache<TMDBEpisodeGroups>("tv-shows-episode-groups", cacheKey, groups);

    return groups;
}

export async function getTvShowEpisodeGroup(groupId: number, cacheKey: string): Promise<TMDBEpisodeGroupDetails> {
    const url = `https://api.themoviedb.org/3/tv/episode_group/${groupId}`;

    const group = await queue<TMDBEpisodeGroupDetails>(() =>
        fetch(url, {
            headers: {
                accept: "application/json",
                Authorization: `Bearer ${TMDB_API_KEY}`,
            },
        })
    );

    await writeSafeCache<TMDBEpisodeGroupDetails>("tv-shows-episode-group", cacheKey, group);

    return group;
}




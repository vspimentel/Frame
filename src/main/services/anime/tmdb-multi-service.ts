import { TMDBMovieSearch, TMDBMultiResult, TMDBMultiSearch } from "../../types/tmdb";
import { createRequestQueue, normalizeTitle } from "../../utils/common";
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

export async function searchMedia(query: string, year: number | undefined = undefined): Promise<TMDBMultiResult[]> {
    const url = new URL("https://api.themoviedb.org/3/search/multi");

    url.searchParams.append("query", query);
    url.searchParams.append("language", "en-US");
    url.searchParams.append("include_adult", "false");
    url.searchParams.append("page", "1");

    if (year) {
        url.searchParams.append("year", year.toString());
    }

    const results = await queue<TMDBMultiSearch>(() =>
        fetch(url, {
            headers: {
                accept: "application/json",
                Authorization: `Bearer ${TMDB_API_KEY}`,
            },
        })
    );

    return results.results;
}



export function pickBestMatch(title: string, candidates: TMDBMultiResult[]): TMDBMultiResult | null {
    if (candidates.length === 0) return null;
    const target = title.toLowerCase();
    const exact = candidates.find((candidate) =>
        [candidate.title].some((t) => t && normalizeTitle(t).toLowerCase() === target),
    );
    return (exact ?? candidates[0]);
}

import { MediaCounts } from "#types/common";
import { getAnimeCount } from "../database/services/anime-db-service";
import { getMoviesCount } from "../database/services/movie-db-service";
import { getTvShowCount } from "../database/services/tv-show-db-service";

export async function getMediaCounts(): Promise<MediaCounts> {
    const movies = await getMoviesCount();
    const anime = await getAnimeCount();
    const tvShows = await getTvShowCount();

    return {
        movies: movies,
        tvShows: tvShows,
        anime: anime,
        games: 0,
        galleries: 0
    };
}

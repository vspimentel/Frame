import { MediaCounts } from "#types/common";
import { getAnimeCount } from "../database/services/anime-db-service";
import { getMoviesCount } from "../database/services/movie-db-service";

export async function getMediaCounts(): Promise<MediaCounts> {
    const movies = await getMoviesCount();
    const anime = await getAnimeCount();

    return {
        movies: movies,
        tvShows: 0,
        anime: anime,
        games: 0,
        galleries: 0
    };
}

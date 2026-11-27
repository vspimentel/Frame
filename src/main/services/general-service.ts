import { MediaCounts } from "#types/common";
import { getMoviesCount } from "../database/services/movie-db-service";

export async function getMediaCounts(): Promise<MediaCounts> {
    const movies = await getMoviesCount();

    return {
        movies: movies,
        tvShows: 0,
        anime: 0,
        games: 0,
        galleries: 0
    };
}

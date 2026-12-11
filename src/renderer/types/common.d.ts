import { AnimeEpisode } from "./anime";
import { Movie } from "./movies";

export type AppConfig = {
    tmdbApiKey: string;
    openSubtitlesApiKey: string;
    anilistKey: string;
    moviesFolder: string;
    animeFolder: string;
    VLCPath: string;
    moviePreferences: {
        reviewWith: string;
        ratingSystem: string;
        audioLanguage: string[];
        subtitleLanguage: string[];
    };
    animePreferences: {
        reviewWith: string;
        ratingSystem: string;
        audioLanguage: string[];
        subtitleLanguage: string[];
    }
};

export type MediaCounts = {
    movies: number;
    tvShows: number;
    anime: number;
    games: number;
    galleries: number;
}

type Resolution = {
    width: number;
    height: number;
    tag: string
};

export type Media =
    | Movie
    | MovieUnlisted
    | Anime
    | AnimeUnlisted


export type MediaListed =
    | Movie
    | Anime

export type Episode =
    | AnimeEpisode
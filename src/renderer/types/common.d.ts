import { Movie } from "./movies";

export type AppConfig = {
    tmdbApiKey: string;
    openSubtitlesApiKey: string;
    moviesFolder: string;
    VLCPath: string;
    preferences: {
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

export type Review = {
    id: number;
    mediaId: number;
    letterboxdId: string | null;
    apiId: number | null;
    type: string;
    rating: number | null;
    review: string | null;
    date: string;
}
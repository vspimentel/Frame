import { Review } from "./common";
import { Movie, MovieUnlisted } from "./movies";
import { Anime, AnimeUnlisted } from "./anime";

export type ActivityKind =
    | "movie-watched"
    | "episodes-watched"
    | "series-completed"
    | "game-installed"
    | "game-uninstalled"
    | "game-session"
    | "game-finished"
    | "game-completed";

export type Media =
    | Movie
    | MovieUnlisted
    | Anime
    | AnimeUnlisted

export type ActivityEpisode = {
    id?: string;
    number: string;
    title?: string;
}

export type Activity = {
    id: number;
    media: Media;
    mediaApiId: number | null;
    kind: ActivityKind;
    category: "movie" | "series" | "anime" | "game";
    title: string;
    timestamp: string;
    letterboxdId: string | null;
    anilistId: number | null;
    duration: number | null;
    review?: Review;
    episodes?: ActivityEpisode[];
};

export type ActivityFilters = {
    category: "all" | "movie" | "series" | "anime" | "game";
    query?: string;
    startDate?: string;
    endDate?: string;
};

export type Review = {
    id: number;
    type: string;
    mediaId: number;
    mediaApiId: number | null;
    date: string;
    review: string | null;
    letterboxdId: string | null;
    rating: number | null;
}
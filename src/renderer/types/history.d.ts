import { Review } from "./common";
import { Movie, MovieUnlisted } from "./movies";

export type ActivityKind =
    | "movie-watched"
    | "episodes-watched"
    | "series-completed"
    | "game-installed"
    | "game-uninstalled"
    | "game-session"
    | "game-finished"
    | "game-completed";

export type Activity = {
    id: number;
    media: Movie | MovieUnlisted;
    mediaApiId: number | null;
    kind: ActivityKind;
    category: "movie" | "series" | "anime" | "game";
    title: string;
    timestamp: string;
    letterboxdId: string | null;
    duration: number | null;
    review?: Review;
    // episodes?: { number: string; name: string }[];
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
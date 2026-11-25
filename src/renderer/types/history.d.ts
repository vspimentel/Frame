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
    letterboxdId?: string;
    apiId?: number;
    kind: ActivityKind;
    category: "movie" | "series" | "anime" | "game";
    media: Movie | MovieUnlisted;
    timestamp: string;
    review?: Review;
    duration?: string;
    // episodes?: { number: string; name: string }[];
};

export type ActivityFilters = {
    category: "all" | "movie" | "series" | "anime" | "game";
    query?: string;
    startDate?: string;
    endDate?: string;
};

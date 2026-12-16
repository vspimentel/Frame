import { Media } from "./common";

export type ActivityKind =
    | "movie-watched"
    | "episodes-watched"
    | "series-completed"
    | "game-installed"
    | "game-uninstalled"
    | "game-session"
    | "game-finished"
    | "game-completed";

export type ActivityEpisode = {
    id?: string;
    number: string;
    title?: string;
    season?: string;
}

export type Activity = {
    id: number;
    media: Media;
    mediaApiId: number | null;
    kind: ActivityKind;
    category: "movie" | "tv" | "anime" | "game";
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

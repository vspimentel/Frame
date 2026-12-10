import { Anime, AnimeEpisode } from "#types/anime";

export type AnimeFolder = {
    path: string;
    root: string;
    name: string;
    videoFiles: string[];
    subtitleFolder?: string;
    subtitleFiles: string[];
    torrentFiles: string[];
};

export type AnimeDetails = {
    anime: Anime;
    myReviews: Review[];
    characters?: AnilistCharacter[];
    crew?: AnilistCrew[];
    reviews?: AnilistReview[];
    recommendations?: AnilistRecommendation[];
}

export type AnimeRawMapping = {
    type: string,
    anilist_id?: number,
    themoviedb_id?: {
        tv?: number,
        movie?: number[],
    }
    season: {
        tmdb?: number,
    }
}

export type AnimeMapping = {
    type: string | null;
    tmdbId: number | null;
    season: number | null;
}
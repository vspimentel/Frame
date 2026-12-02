export type Anime = {
    id: number;
    tmdbId: number | null;
    tmdbTitle: string | null;
    kitsuId: number | null;
    anilistId: number | null;
    folder: string | null;
    root: string | null;
    cacheKey: string;
    title: string | null;
    format: string | null;
    season: string | null;
    seasonYear: number | null;
    originalTitle: string | null;
    description: string | null;
    studios: string | null;
    genres: string | null;
    episodes: number | null;
    poster: string | null;
    posterFilename: string | null;
    originalPoster: string | null;
    backdrop: string | null;
    originalBackdrop: string | null;
    backdropFilename: string | null;
    duration: number | null;
}

export type AnimeListPreferences = {
    layout: string,
    sortBy: string,
    sortDirection: string,
    query: string,
}

export type AnimeEpisode = {
    id: number;
    mediaId: number;
    type: string;
    filename: string | null;
    number: number | null;
    title: string | null;
    duration: number | null;
    thumbnail: string | null;
}
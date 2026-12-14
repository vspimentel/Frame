export type Anime = {
    id: number,
    anilistId: number | null,
    tmdbId: number | null,
    tmdbTitle: string | null,
    folder: string | null,
    root: string | null,
    rating: number | null,
    title: string | null,
    format: string | null,
    season: string | null,
    rating: number | null,
    seasonYear: number | null,
    sources: string | null,
    seasonNumber: number | null,
    status: string | null,
    originalTitle: string | null,
    selectedAudioLanguage: string | null,
    selectedSubtitleLanguage: string | null,
    description: string | null,
    genres: string | null,
    episodes: number | null,
    episodesWatched: number,
    lastWatched: string | null,
    poster: string | null,
    originalPoster: string | null,
    posterFilename: string | null,
    studios: string | null,
    backdrop: string | null,
    originalBackdrop: string | null,
    backdropFilename: string | null,
    duration: number | null,
    metadataRead: number;
    repeated: number;
}

export type AnimeUnlisted = {
    id: number,
    anilistId: number | null,
    title: string | null,
    poster: string | null,
}

export type AnimeListPreferences = {
    layout: string,
    sortBy: string,
    sortDirection: string,
    query: string,
    yearRange: [number, number],
    season: string,
    format: string,
    genre: string,
}

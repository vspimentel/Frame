export type TvShow = {
    id: number;
    tmdbId: number | null;
    folder: string | null;
    root: string | null;
    subtitleFolder: string | null;
    sources: string | null;

    rating: number | null;
    selectedAudioLanguage: string | null;
    selectedSubtitleLanguage: string | null;
    episodesWatched: number;
    lastWatched: string | null;
    status: string | null;

    title: string | null;
    originalTitle: string | null;
    originalLanguage: string | null;
    tagline: string | null;
    overview: string | null;
    releaseDate: string | null;
    duration: number | null;
    genres: string | null;
    countries: string | null;
    episodes: number | null;
    seasons: number | null;
    poster: string | null;
    posterFilename: string | null;
    backdrop: string | null;
    backdropFilename: string | null;

    metadataRead: number;
};

export type TvShowListPreferences = {
    layout: string;
    sortBy: string;
    sortDirection: string;
    query: string;
    yearRange: [number, number];
    genre: string;
};

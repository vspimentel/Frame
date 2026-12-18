export type Game = {
    id: number;
    folder: string | null;
    root: string | null;
    sources: string;
    filesize: number;
    lastPlayed: string | null;
    platform: string | null;
    rating: number | null;
    igdbId: number | null;
    steamId: number | null;
    steamGridId: number | null;
    title: string | null;
    overview: string | null;
    releaseDate: string | null;
    poster: string | null;
    originalPoster: string | null;
    posterFilename: string | null;
    backdrop: string | null;
    originalBackdrop: string | null;
    backdropFilename: string | null;
    genres: string | null;
    countries: string | null;
}

export type GameListPreferences = {
    layout: string,
    sortBy: string,
    sortDirection: string,
    query: string,
    yearRange: [number, number],
    platform: string,
    genre: string,
}

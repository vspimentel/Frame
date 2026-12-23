export type Game = {
    id: number;
    folder: string | null;
    root: string | null;
    sources: string | null;
    filesize: number | null;
    lastPlayed: string | null;
    playtime: number | null;
    rating: number | null;
    platform: string | null;
    target: string | null;
    trackingTitle: string | null;
    trackingTarget: string | null;
    igdbId: number | null;
    steamId: number | null;
    steamGridId: number | null;
    title: string | null;
    overview: string | null;
    releaseDate: string | null;
    poster: string | null;
    posterFilename: string | null;
    originalPoster: string | null;
    backdrop: string | null;
    originalBackdrop: string | null;
    backdropFilename: string | null;
    genres: string | null;
    developers: string | null;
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

export type GameArchive = {
    path: string;
    innerPath?: string;
    password?: string;
    files: GameFile[];
}

export type GameArchivePasswordRequest = {
    message: string;
    retry: (password: string) => Promise<void>
}


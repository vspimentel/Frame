export type AnilistResponse<T> = {
    data?: T;
    errors?: AnilistError[];
}

export type AnilistError = {
    message: string;
    status?: number;
}

export type AnilistSearchResponse = {
    [alias: string]: { media: AnilistMedia[] };
}

export type AnilistDetailsResponse = {
    [page: string]: { media: AnilistMedia[] };
}

export type AnilistMedia = {
    id: number;
    title?: {
        romaji?: string;
        english?: string;
        native?: string;
    },
    season?: string;
    seasonYear?: number;
    format?: string;
    description?: string;
    genres?: string[];
    episodes?: number;
    coverImage?: {
        extraLarge?: string;
    };
    bannerImage?: string;
    duration?: number;
    studios?: {
        nodes?: {
            name?: string;
        }[];
    }
}

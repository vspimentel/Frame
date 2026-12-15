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

type AnilistExtrasConnection = {
    pageInfo: { hasNextPage: boolean };
    edges?: unknown[];
    nodes?: unknown[]
};

export type AnilistExtrasResponse = {
    Media: Record<string, AnilistExtrasConnection>;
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
    countryOfOrigin?: string;
    coverImage?: {
        extraLarge?: string;
    };
    bannerImage?: string;
    duration?: number;
    studios?: { nodes?: { name?: string }[] };
}

export type AnilistUserResponse = {
    Viewer: AnilistUser;
};

export type AnilistUser = {
    id: number;
    name: string
};

export type AnilistActivityResponse = {
    Page: {
        activities: AnilistActivity[]
    }
}

export type AnilistActivity = {
    id: number;
    status: string;
    progress?: string;
    createdAt: number
    media?: {
        id: number;
        title: { romaji?: string; english?: string };
        coverImage: { large?: string }
    };
}

export type AnimeExtras = {
    characters: AnilistCharacter[];
    staff: AnilistCrew[];
    reviews: AnilistReview[];
    recommendations: AnilistRecommendation[];
};

export type AnilistCharacter = {
    role: string;
    node: {
        id: number;
        name: { full?: string };
        image: { medium?: string };
    };
    voiceActors: {
        id: number;
        name: { full?: string };
        image: { medium?: string };
    }[];
};

export type AnilistCrew = {
    role: string;
    node: {
        id: number;
        name: { full?: string };
        image: { medium?: string };
    };
};

export type AnilistReview = {
    id: number;
    summary?: string;
    score: number;
    siteUrl: string;
    user?: {
        name: string;
        avatar: { medium?: string };
    };
};

type AnilistRecommendation = {
    mediaRecommendation: {
        id: number;
        title: {
            romaji?: string;
            english?: string;
        };
        coverImage: {
            extraLarge?: string;
        };
        seasonYear?: number;
        siteUrl: string;
        library_id: number;
    };
};

export type AnilistImportResponse = {
    activities?: {
        pageInfo: { hasNextPage: boolean };
        activities: AnilistActivity[]
    };
    lists?: {
        hasNextChunk: boolean;
        lists: { entries: AnilistListEntry[] }[]
    };
};

export type AnilistListEntry = {
    mediaId: number;
    progress: number;
    score?: number;
    notes?: string;
    repeat?: number;
    updatedAt?: number;
    createdAt: number;
    status: string;
}

export type AnilistImportResult = {
    importedActivities: number;
    importedEntries: number
};

export type AnilistProgressSource = {
    status: string | null;
    episodes: number | null;
    episodesWatched: number | null;
    repeated: number | null;
};

export type AnilistProgressUpdate = {
    status: string;
    progress: number;
    repeat: number
};

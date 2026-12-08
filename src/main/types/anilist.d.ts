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
    progress: string | null;
    createdAt: number
}


export type AniListConnection<T> = {
    edges: T[];
    pageInfo: {
        hasNextPage: boolean;
    };
};

export type ConnectionsResponse<T> = {
    Media: Record<string, AniListConnection<T>> | null;
};

export type AnilistCharacter = {
    role: string;
    node: {
        id: number;
        name: { full?: string };
        image: { large?: string };
        favourites: number;
    };
    voiceActors: {
        id: number;
        name: { full?: string };
        image: { large?: string };
    }[];
};

export type AnilistCrew = {
    role: string;
    node: {
        id: number;
        name: { full?: string };
        image: { large?: string };
        favourites: number;
    };
};

export type AnilistReview = {
    node: {
        id: number;
        score?: number;
        siteUrl: string;
        summary?: string;
        user?: {
            id: number;
            name: string;
            avatar: { large?: string };
        };
    };
};

type AnilistRecommendation = {
    node: {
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
};
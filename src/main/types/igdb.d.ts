export type IGDBGameSearch = IGDBGameResult[]

export type IGDBGameResult = {
    id: number;
    name: string;
    cover: IGDBImage;
    first_release_date: number;
    summary: string;
    platforms: IGDBPlatform[];
    involved_companies: IGDBCompany[];
    url: string;
    library_id: number;
}

export type IGDBImage = {
    id: number;
    image_id: string;
    image_type?: {
        id: number;
        name: string;
    };
}

export type IGDBExternalGame = {
    id: number;
    uid: string;
    external_game_source: {
        id: number;
        name: string;
    };
}

export type IGDBGenre = {
    id: number;
    name: string;
}

export type IGDBCompany = {
    id: number;
    company: {
        id: number;
        name: string;
    }
    developer: boolean;
    publisher: boolean;
}

export type IGDBPlatform = {
    id: number;
    name: string;
}
export type IGDBGameDetails = {
    id: number;
    artworks: IGDBImage[],
    cover: IGDBImage,
    external_games: IGDBExternalGame[],
    first_release_date: number,
    genres: IGDBGenre[],
    involved_companies: IGDBCompany[],
    name: string,
    platforms: IGDBPlatform[],
    summary: string
}

type IGDBPopularity = {
    game_id: number;
    value: number;
};

type IGDBTimeToBeat = {
    game_id: number;
    hastily?: number;
    normally?: number;
    completely?: number;
    count?: number;
};


export type IGDBExtras = {
    similar_games?: IGDBGameResult[];
    screenshots?: IGDBImage[];
    rating?: number;
    rating_count?: number;
    aggregated_rating?: number;
    aggregated_rating_count?: number;
    total_rating?: number;
    total_rating_count?: number;
}
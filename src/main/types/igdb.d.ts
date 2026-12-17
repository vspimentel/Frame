export type IGDBGameSearch = IGDBGameResult[]

export type IGDBGameResult = {
    id: number;
    name: string;
    cover: IGDBImage;
    first_release_date: number;
}

export type IGDBImage = {
    id: number;
    image_id: string;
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
    "artworks": IGDBImage[],
    "cover": IGDBImage,
    "external_games": IGDBExternalGame[],
    "first_release_date": number,
    "genres": IGDBGenre[],
    "involved_companies": IGDBCompany[],
    "name": string,
    "platforms": IGDBPlatform[],
    "summary": string
}
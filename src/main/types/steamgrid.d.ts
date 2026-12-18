
export type SteamGridSearch = {
    data: SteamGridResult[];
}

export type SteamGridResult = {
    id: number;
    name: string;
    release_date: number;
}

export type SteamGridImage = {
    width: number,
    height: number,
    mime: string,
    language: string,
    url: string,
}

export type SteamGridImages = {
    data: SteamGridImage[];
}
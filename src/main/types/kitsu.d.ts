export type KitsuSearch = {
    hits: KitsuResult[];
}

export type KitsuResult = {
    id: string;
    titles: KitsuTitles;
    abbreviatedTitles: string[];
    canonicalTitle: string;
    subtype: string;
    description: {
        en?: string;
    }
    posterImage?: {
        large: string;
    }
    startDate: string;
}

export type KitsuDetails = {
    data: KitsuMedia;
    included: KitsuIncluded[];
}

export type KitsuTitles = {
    en_jp?: string;
    en?: string;
    en_cn?: string;
    en_us?: string;
    ja_jp?: string;
}

export type KitsuMedia = {
    id: string;
    attributes: {
        titles: KitsuTitles;
        subtype: string;
        startDate: string;
        description: string;
        episodeCount: number;
        posterImage?: {
            large: string;
        }
        coverImage?: {
            large: string;
        }
        episodeLength: number;
    }
}

export type KitsuIncluded = {
    id: string;
    type: string;
    attributes: any;
    relationships?: Record<string, KitsuRelationship>;
}

export type KitsuRelationship = {
    data?: {
        id: string;
    }
}

export type KitsuMapping = {
    externalSite: string,
    externalId: string
}

export type KitsuEpisodes = {
    data: KitsuEpisode[];
    links: {
        next?: string;
    }
}


export type KitsuEpisode = {
    id: string;
    attributes: {
        synopsis?: string;
        titles: KitsuTitles;
        number?: number;
        airdate?: string;
        airdate?: string;
        length?: number;
        thumbnail?: {
            original?: string;
        }
    }
}

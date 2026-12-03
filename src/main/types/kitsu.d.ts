export type KitsuSearch = {
    hits: KitsuResult[];
}

export type KitsuResult = {
    id: string;
    titles: {
        en_jp?: string;
        en?: string;
        en_cn?: string;
        en_us?: string;
        ja_jp?: string;
    }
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

export type KitsuMedia = {
    id: string;
    attributes: {
        titles: {
            en_jp?: string;
            en?: string;
            en_cn?: string;
            en_us?: string;
            ja_jp?: string;
        }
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

export type KitsuGenre = {
    name: string
}

export type KitsuProduction = {
    role: string,
}

export type KitsuProducer = {
    name: string
}
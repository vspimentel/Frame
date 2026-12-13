export type ParsedEpisode = {
    file: string;
    number?: number;
    season?: number;
};

export type EpisodeFileIndex = {
    byNumber: Map<number, string[]>;
    bySeasonNumber: Map<string, string[]>;
    unmatched: string[];
};


export type GroupData = {
    type: string,
    title: string;
    anilistId: number;
    anilistEpisodes?: number;
}

export type SourceSeasonData = {
    tmdbId: number;
    season: number;
    episodes: string[];
}

export type SourceGroupData = {
    episodeGroup: number;
    group: number;
    episodes: string[];
}

export type SourceLocalData = {
    episodes: LocalEpisode[]
}

export type LocalEpisode = {
    file: string;
    title: string;
    number: number;
}

export type ActivityEpisode = {
    id?: string;
    number: number;
    title?: string;
}

export type ParsedEpisode = {
    file: string;
    number?: number;
    season?: number;
};

export type EpisodeIndex = {
    byNumber: Map<number, string[]>;
    bySeasonNumber: Map<string, string[]>;
    unmatched: string[];
};

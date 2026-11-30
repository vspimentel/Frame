import { Anime, AnimeEpisode } from "#types/anime";

export type AnimeFolder = {
    path: string;
    root: string;
    name: string;
    videoFiles: string[];
};


export type AnimeDetails = {
    anime: Anime;
    episodes: AnimeEpisode[];
}
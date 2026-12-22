import { AnimeUnlisted, GameUnlisted, MovieUnlisted, TvShowUnlisted } from "../../main/database/schema";
import { AnimeEpisode } from "./anime";
import { Movie } from "./movies";
import { TvShow } from "./tv";
import { Game } from "./game";
import { Anime } from "./anime";
import { Review } from "./review";

export type AppConfig = {
    tmdbApiKey: string;
    openSubtitlesApiKey: string;
    anilistKey: string;
    moviesFolder: string;
    tvShowsFolder: string;
    animeFolder: string;
    gamesFolder: string;
    VLCPath: string;
    igdbClientId: string;
    igdbClientSecret: string;
    steamGridKey: string;
    moviePreferences: {
        reviewWith: string;
        ratingSystem: string;
        audioLanguage: string[];
        subtitleLanguage: string[];
    };
    animePreferences: {
        reviewWith: string;
        ratingSystem: string;
        audioLanguage: string[];
        subtitleLanguage: string[];
    };
    tvPreferences: {
        reviewWith: string;
        ratingSystem: string;
        audioLanguage: string[];
        subtitleLanguage: string[];
    };
    gamePreferences: {
        reviewWith: string;
        ratingSystem: string;
        ps4Address: string;
        ps3Address: string;
        ps2EmuPath: string;
        ps2IsoFolder: string;
        installedGamesFolder: string;
    };
};

export type MediaCounts = {
    movies: number;
    tvShows: number;
    anime: number;
    games: number;
    galleries: number;
}

type Resolution = {
    width: number;
    height: number;
    tag: string
};

export type MediaMetadata = {
    filesize: number;
    extension: string | null;
    resolution: Resolution;
    videoCodec: string | null;
    audioCodecs: string[];
    audioLanguage: string;
    subtitleLanguage: string;
}

export type Media =
    | Movie
    | MovieUnlisted
    | Anime
    | AnimeUnlisted
    | TvShow
    | TvShowUnlisted
    | Game
    | GameUnlisted;

export type MediaListed =
    | Movie
    | Anime
    | TvShow
    | Game;

export type Episode = {
    id: number;
    mediaId: number;
    type: string,
    tmdbId: number | null,
    filename: string | null,
    filesize: number | null,
    resolution: string | null,
    videoCodec: string | null,
    audioCodecs: string | null,
    audioLanguages: string | null,
    subtitleLanguages: string | null,
    subtitleFiles: string | null,
    ohash: string | null,
    lastPlaytime: number | null,
    lastWatched: string | null,
    number: number | null,
    description: string | null,
    airDate: string | null,
    title: string | null,
    duration: number | null,
    thumbnail: string | null,
    groupId: number | null,
}



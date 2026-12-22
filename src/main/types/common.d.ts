
import { Anime, AnimeUnlisted, Game, GameUnlisted, Movie, MovieUnlisted, TvShow, TvShowUnlisted } from "../database/schema";

export type Media = Movie | Anime | TvShow | Game | MovieUnlisted | AnimeUnlisted | TvShowUnlisted | GameUnlisted;
export type MediaListed = Movie | Anime | TvShow | Game;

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

export type VideoMetadata = {
  filesize: number;
  ohash: string;
  resolution: MovieResolution;
  videoCodec?: string;
  duration?: number;
  audioCodecs: string[];
  audioLanguages: string[];
  subtitleLanguages: string[];
}

export type PlaybackResult = {
  lastTime: number;
  length: number;
  finished: boolean;
}

export type ResultResponse = {
  success: boolean;
  message?: string;
}

export type DownloadSource = {
  type: "torrent" | "link";
  source: string;
}

export type SubtitleFile = {
  file: string;
  language: string;
}

export type Entry = {
  name: string;
  size: number;
  directory: boolean;
  encrypted: boolean;
  original: string
};


export type UsbDrive = {
  path: string;
  label: string;
  size: number | null
};

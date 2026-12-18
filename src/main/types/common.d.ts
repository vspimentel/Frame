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


import { TvShow } from "../database/schema/tv-show";

export type MediaListed = Movie | Anime | TvShow;

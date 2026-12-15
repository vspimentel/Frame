import fs from "node:fs";
import path from "node:path";
import { app } from "electron";
import { AppConfig, ResultResponse } from "../types/common";


const defaultConfig: AppConfig = {
  tmdbApiKey: "",
  openSubtitlesApiKey: "",
  anilistKey: "",
  moviesFolder: "",
  tvShowsFolder: "",
  animeFolder: "",
  VLCPath: "",
  moviePreferences: {
    reviewWith: "local",
    ratingSystem: "over5",
    audioLanguage: [],
    subtitleLanguage: [],
  },
  animePreferences: {
    reviewWith: "local",
    ratingSystem: "over5",
    audioLanguage: [],
    subtitleLanguage: [],
  },
  tvPreferences: {
    reviewWith: "local",
    ratingSystem: "over5",
    audioLanguage: [],
    subtitleLanguage: [],
  },
}

export function getConfig(): AppConfig {
  const configPath = path.join(
    app.getPath("userData"),
    "config",
    "config.json"
  );

  if (!fs.existsSync(configPath)) {
    fs.mkdirSync(path.dirname(configPath), { recursive: true });
    fs.writeFileSync(configPath, JSON.stringify(defaultConfig, null, 2), "utf8");
  }

  const config = JSON.parse(fs.readFileSync(configPath, "utf8")) as AppConfig;

  return {
    tmdbApiKey: config.tmdbApiKey ? config.tmdbApiKey : "",
    openSubtitlesApiKey: config.openSubtitlesApiKey ? config.openSubtitlesApiKey : "",
    anilistKey: config.anilistKey ? config.anilistKey : "",
    moviesFolder: config.moviesFolder ? config.moviesFolder : "",
    tvShowsFolder: config.tvShowsFolder ? config.tvShowsFolder : "",
    animeFolder: config.animeFolder ? config.animeFolder : "",
    VLCPath: config.VLCPath ? config.VLCPath : "",
    moviePreferences: {
      reviewWith: config.moviePreferences?.reviewWith ? config.moviePreferences.reviewWith : "local",
      ratingSystem: config.moviePreferences?.ratingSystem ? config.moviePreferences.ratingSystem : "over5",
      audioLanguage: config.moviePreferences?.audioLanguage ? config.moviePreferences.audioLanguage : [],
      subtitleLanguage: config.moviePreferences?.subtitleLanguage ? config.moviePreferences.subtitleLanguage : [],
    },
    animePreferences: {
      reviewWith: config.animePreferences?.reviewWith ? config.animePreferences.reviewWith : "local",
      ratingSystem: config.animePreferences?.ratingSystem ? config.animePreferences.ratingSystem : "over5",
      audioLanguage: config.animePreferences?.audioLanguage ? config.animePreferences.audioLanguage : [],
      subtitleLanguage: config.animePreferences?.subtitleLanguage ? config.animePreferences.subtitleLanguage : [],
    },
    tvPreferences: {
      reviewWith: config.tvPreferences?.reviewWith ?? "local",
      ratingSystem: config.tvPreferences?.ratingSystem ?? "over5",
      audioLanguage: config.tvPreferences?.audioLanguage ?? [],
      subtitleLanguage: config.tvPreferences?.subtitleLanguage ?? [],
    }
  };
}

export function setConfig(newConfig: string): ResultResponse {
  const configPath = path.join(
    app.getPath("userData"),
    "config",
    "config.json"
  );

  if (!fs.existsSync(configPath)) {
    return {
      success: false,
      message: `Config file not found: ${configPath}`
    };
  }

  const parsedConfig = JSON.parse(newConfig) as AppConfig;
  const config = JSON.parse(fs.readFileSync(configPath, "utf8")) as AppConfig;

  const updatedConfig: AppConfig = {
    tmdbApiKey: parsedConfig.tmdbApiKey ?? config.tmdbApiKey,
    openSubtitlesApiKey: parsedConfig.openSubtitlesApiKey ?? config.openSubtitlesApiKey,
    moviesFolder: parsedConfig.moviesFolder ?? config.moviesFolder,
    tvShowsFolder: parsedConfig.tvShowsFolder ?? config.tvShowsFolder ?? "",
    anilistKey: parsedConfig.anilistKey ?? config.anilistKey,
    animeFolder: parsedConfig.animeFolder ?? config.animeFolder,
    VLCPath: parsedConfig.VLCPath ?? config.VLCPath,
    moviePreferences: {
      reviewWith: parsedConfig.moviePreferences?.reviewWith ?? config.moviePreferences.reviewWith,
      ratingSystem: parsedConfig.moviePreferences?.ratingSystem ?? config.moviePreferences.ratingSystem,
      audioLanguage: parsedConfig.moviePreferences?.audioLanguage ?? config.moviePreferences.audioLanguage,
      subtitleLanguage: parsedConfig.moviePreferences?.subtitleLanguage ?? config.moviePreferences.subtitleLanguage,
    },
    animePreferences: {
      reviewWith: parsedConfig.animePreferences?.reviewWith ?? config.animePreferences.reviewWith,
      ratingSystem: parsedConfig.animePreferences?.ratingSystem ?? config.animePreferences.ratingSystem,
      audioLanguage: parsedConfig.animePreferences?.audioLanguage ?? config.animePreferences.audioLanguage,
      subtitleLanguage: parsedConfig.animePreferences?.subtitleLanguage ?? config.animePreferences.subtitleLanguage,
    },
    tvPreferences: {
      reviewWith: parsedConfig.tvPreferences?.reviewWith ?? config.tvPreferences?.reviewWith ?? "local",
      ratingSystem: parsedConfig.tvPreferences?.ratingSystem ?? config.tvPreferences?.ratingSystem ?? "over5",
      audioLanguage: parsedConfig.tvPreferences?.audioLanguage ?? config.tvPreferences?.audioLanguage ?? [],
      subtitleLanguage: parsedConfig.tvPreferences?.subtitleLanguage ?? config.tvPreferences?.subtitleLanguage ?? [],
    },
  };

  try {
    fs.writeFileSync(configPath, JSON.stringify(updatedConfig, null, 2), "utf8");
    return {
      success: true,
      message: "Config updated successfully."
    };
  } catch (error) {
    return {
      success: false,
      message: `Error updating config: ${error}`
    };
  }
}

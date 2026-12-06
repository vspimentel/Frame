import fs from "node:fs";
import path from "node:path";
import { app } from "electron";
import { AppConfig, ResultResponse } from "../types/common";

/**
 * Loads the application configuration from the config.json file.
 * @returns {AppConfig} The application configuration.
 * @throws {Error} Throws an error if the config file does not exist or cannot be read.
 */
export function getConfig(): AppConfig {
  const configPath = path.join(
    app.getPath("userData"),
    "config",
    "config.json"
  );

  if (!fs.existsSync(configPath)) throw new Error(`Config file not found: ${configPath}`);

  const config = JSON.parse(fs.readFileSync(configPath, "utf8")) as AppConfig;

  return {
    tmdbApiKey: config.tmdbApiKey ? config.tmdbApiKey : "",
    openSubtitlesApiKey: config.openSubtitlesApiKey ? config.openSubtitlesApiKey : "",
    moviesFolder: config.moviesFolder ? config.moviesFolder : "",
    animeFolder: config.animeFolder ? config.animeFolder : "",
    VLCPath: config.VLCPath ? config.VLCPath : "",
    moviePreferences: {
      reviewWith: config.moviePreferences?.reviewWith ? config.moviePreferences.reviewWith : "letterboxd",
      ratingSystem: config.moviePreferences?.ratingSystem ? config.moviePreferences.ratingSystem : "over5",
      audioLanguage: config.moviePreferences?.audioLanguage ? config.moviePreferences.audioLanguage : [],
      subtitleLanguage: config.moviePreferences?.subtitleLanguage ? config.moviePreferences.subtitleLanguage : [],
    },
    animePreferences: {
      reviewWith: config.animePreferences?.reviewWith ? config.animePreferences.reviewWith : "anilist",
      ratingSystem: config.animePreferences?.ratingSystem ? config.animePreferences.ratingSystem : "over5",
      audioLanguage: config.animePreferences?.audioLanguage ? config.animePreferences.audioLanguage : [],
      subtitleLanguage: config.animePreferences?.subtitleLanguage ? config.animePreferences.subtitleLanguage : [],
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
    tmdbApiKey: parsedConfig.tmdbApiKey ? parsedConfig.tmdbApiKey : config.tmdbApiKey,
    openSubtitlesApiKey: parsedConfig.openSubtitlesApiKey ? parsedConfig.openSubtitlesApiKey : config.openSubtitlesApiKey,
    moviesFolder: parsedConfig.moviesFolder ? parsedConfig.moviesFolder : config.moviesFolder,
    animeFolder: parsedConfig.animeFolder ? parsedConfig.animeFolder : config.animeFolder,
    VLCPath: parsedConfig.VLCPath ? parsedConfig.VLCPath : config.VLCPath,
    moviePreferences: {
      reviewWith: parsedConfig.moviePreferences?.reviewWith ? parsedConfig.moviePreferences.reviewWith : config.moviePreferences.reviewWith,
      ratingSystem: parsedConfig.moviePreferences?.ratingSystem ? parsedConfig.moviePreferences.ratingSystem : config.moviePreferences.ratingSystem,
      audioLanguage: parsedConfig.moviePreferences?.audioLanguage ? parsedConfig.moviePreferences.audioLanguage : config.moviePreferences.audioLanguage,
      subtitleLanguage: parsedConfig.moviePreferences?.subtitleLanguage ? parsedConfig.moviePreferences.subtitleLanguage : config.moviePreferences.subtitleLanguage,
    },
    animePreferences: {
      reviewWith: parsedConfig.animePreferences?.reviewWith ? parsedConfig.animePreferences.reviewWith : config.animePreferences.reviewWith,
      ratingSystem: parsedConfig.animePreferences?.ratingSystem ? parsedConfig.animePreferences.ratingSystem : config.animePreferences.ratingSystem,
      audioLanguage: parsedConfig.animePreferences?.audioLanguage ? parsedConfig.animePreferences.audioLanguage : config.animePreferences.audioLanguage,
      subtitleLanguage: parsedConfig.animePreferences?.subtitleLanguage ? parsedConfig.animePreferences.subtitleLanguage : config.animePreferences.subtitleLanguage,
    }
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
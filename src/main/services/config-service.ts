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
    preferences: {
      reviewWith: config.preferences?.reviewWith ? config.preferences.reviewWith : "letterboxd",
      ratingSystem: config.preferences?.ratingSystem ? config.preferences.ratingSystem : "over5",
      audioLanguage: config.preferences?.audioLanguage ? config.preferences.audioLanguage : [],
      subtitleLanguage: config.preferences?.subtitleLanguage ? config.preferences.subtitleLanguage : [],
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
    preferences: {
      reviewWith: parsedConfig.preferences?.reviewWith ? parsedConfig.preferences.reviewWith : config.preferences.reviewWith,
      ratingSystem: parsedConfig.preferences?.ratingSystem ? parsedConfig.preferences.ratingSystem : config.preferences.ratingSystem,
      audioLanguage: parsedConfig.preferences?.audioLanguage ? parsedConfig.preferences.audioLanguage : config.preferences.audioLanguage,
      subtitleLanguage: parsedConfig.preferences?.subtitleLanguage ? parsedConfig.preferences.subtitleLanguage : config.preferences.subtitleLanguage,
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
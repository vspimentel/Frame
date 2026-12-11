import { integer, sqliteTable, text, real, unique } from "drizzle-orm/sqlite-core";

export const Movie = sqliteTable("movies", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  folder: text("folder"),
  root: text("root"),
  videoFile: text("video_file"),
  subtitleFiles: text("subtitle_files").default("[]"),
  sources: text("sources").default("[]"),
  filesize: integer("filesize"),
  resolution: text("resolution").default("{}"),
  videoCodec: text("video_codec"),
  audioCodecs: text("audio_codecs").default("[]"),
  audioLanguages: text("audio_languages").default("[]"),
  subtitleLanguages: text("subtitle_languages").default("[]"),
  selectedAudioLanguage: text("selected_audio_language"),
  selectedSubtitleLanguage: text("selected_subtitle_language"),
  lastPlaytime: integer("last_playtime"),
  lastWatched: text("last_watched"),
  ohash: text("ohash"),
  rating: real("rating").default(0),
  tmbdId: integer("tmdb_id"),
  title: text("title"),
  originalTitle: text("original_title"),
  originalLanguage: text("original_language"),
  tagline: text("tagline"),
  overview: text("overview"),
  releaseDate: text("release_date"),
  duration: integer("duration"),
  poster: text("poster"),
  posterFilename: text("poster_filename"),
  thumbnail: text("thumbnail"),
  backdrop: text("backdrop"),
  backdropFilename: text("backdrop_filename"),
  genres: text("genres"),
  countries: text("countries")
},
  (table) => [
    unique("movie_unique_root_folder").on(table.root, table.folder),
  ]
);

export type Movie = typeof Movie.$inferSelect;
export type NewMovie = typeof Movie.$inferInsert;
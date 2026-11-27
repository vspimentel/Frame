import { integer, sqliteTable, text, real, unique } from "drizzle-orm/sqlite-core";

export const Movie = sqliteTable("movies", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  folder: text("folder").notNull(),
  root: text("root"),
  videoFile: text("video_file").notNull(),
  subtitleFiles: text("subtitle_files"),
  sources: text("sources"),
  filesize: integer("filesize"),
  resolution: text("resolution"),
  videoCodec: text("video_codec"),
  audioCodecs: text("audio_codecs"),
  audioLanguages: text("audio_languages"),
  subtitleLanguages: text("subtitle_languages"),
  selectedAudioLanguage: text("selected_audio_language").default("").notNull(),
  selectedSubtitleLanguage: text("selected_subtitle_language").default("").notNull(),
  lastPlaytime: integer("last_playtime"),
  cacheKey: text("cache_key").notNull().unique(),
  ohash: text("ohash"),
  rating: real("rating"),
  tmbdId: integer("tmdb_id"),
  title: text("title"),
  originalTitle: text("original_title"),
  originalLanguage: text("original_language"),
  tagline: text("tagline"),
  overview: text("overview"),
  releaseDate: text("release_date"),
  duration: text("duration"),
  voteAverage: real("vote_average"),
  voteCount: integer("vote_count"),
  poster: text("poster"),
  posterFilename: text("poster_filename"),
  backdrop: text("backdrop"),
  backdropFilename: text("backdrop_filename"),
  genres: text("genres"),
  countries: text("countries")
},
  (table) => [
    unique("unique_root_folder").on(table.root, table.folder),
  ]
);

export type Movie = typeof Movie.$inferSelect;
export type NewMovie = typeof Movie.$inferInsert;
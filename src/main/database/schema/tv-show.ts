import { integer, real, sqliteTable, text, unique } from "drizzle-orm/sqlite-core";

export const TvShow = sqliteTable("tv-shows", {
    id: integer("id").primaryKey({ autoIncrement: true }),
    tmdbId: integer("tmdb_id"),
    folder: text("folder"),
    root: text("root"),
    subtitleFolder: text("subtitle_folder"),
    sources: text("sources").default("[]"),

    rating: real("rating").default(0),
    selectedAudioLanguage: text("selected_audio_language"),
    selectedSubtitleLanguage: text("selected_subtitle_language"),
    episodesWatched: integer("episodes_watched").notNull().default(0),
    lastWatched: text("last_watched"),
    repeated: integer("repeated").notNull().default(0),
    status: text("status"),

    title: text("title"),
    originalTitle: text("original_title"),
    originalLanguage: text("original_language"),
    tagline: text("tagline"),
    overview: text("overview"),
    releaseDate: text("release_date"),
    duration: integer("duration"),
    genres: text("genres"),
    countries: text("countries"),
    episodes: integer("episodes"),
    seasons: integer("seasons"),
    poster: text("poster"),
    posterFilename: text("poster_filename"),
    backdrop: text("backdrop"),
    backdropFilename: text("backdrop_filename"),

    metadataRead: integer("metadata_read").notNull().default(0),
},
    (table) => [
        unique("tv_show__unique_root_folder").on(table.root, table.folder),
    ]
);

export type TvShow = typeof TvShow.$inferSelect;
export type NewTvShow = typeof TvShow.$inferInsert;

import { integer, real, sqliteTable, text, unique } from "drizzle-orm/sqlite-core";

export const Anime = sqliteTable("anime", {
    id: integer("id").primaryKey({ autoIncrement: true }),
    anilistId: integer("anilist_id"),
    tmdbId: integer("tmdb_id"),
    tmdbTitle: text("tmdb_title"),
    folder: text("folder"),
    root: text("root"),
    cacheKey: text("cache_key").notNull().unique(),
    rating: real("rating"),
    title: text("title"),
    format: text("format"),
    season: text("season"),
    seasonYear: integer("season_year"),
    seasonNumber: integer("season_number"),
    originalTitle: text("original_title"),
    description: text("description"),
    genres: text("genres"),
    selectedAudioLanguage: text("selected_audio_language").default(""),
    selectedSubtitleLanguage: text("selected_subtitle_language").default(""),
    episodes: integer("episodes"),
    episodesWatched: integer("episodes_watched").notNull().default(0),
    lastWatched: text("last_watched"),
    poster: text("poster"),
    originalPoster: text("original_poster"),
    posterFilename: text("poster_filename"),
    studios: text("studios"),
    status: text("status"),
    backdrop: text("backdrop"),
    originalBackdrop: text("original_backdrop"),
    backdropFilename: text("backdrop_filename"),
    sources: text("sources"),
    duration: integer("duration"),
    metadataRead: integer("metadata_read").notNull().default(0),
    repeated: integer("repeated").notNull().default(0)
},
    (table) => [
        unique("anime_unique_root_folder").on(table.root, table.folder),
    ]
);

export type Anime = typeof Anime.$inferSelect;
export type NewAnime = typeof Anime.$inferInsert;
import { integer, sqliteTable, text, unique } from "drizzle-orm/sqlite-core";

export const Anime = sqliteTable("anime", {
    id: integer("id").primaryKey({ autoIncrement: true }),
    kitsuId: integer("kitsu_id"),
    anilistId: integer("anilist_id"),
    tmdbId: integer("tmdb_id"),
    tmdbTitle: text("tmdb_title"),
    folder: text("folder"),
    root: text("root"),
    cacheKey: text("cache_key").notNull().unique(),
    title: text("title"),
    format: text("format"),
    season: text("season"),
    seasonYear: integer("season_year"),
    originalTitle: text("original_title"),
    description: text("description"),
    genres: text("genres"),
    episodes: integer("episodes"),
    poster: text("poster"),
    originalPoster: text("original_poster"),
    posterFilename: text("poster_filename"),
    studios: text("studios"),
    backdrop: text("backdrop"),
    originalBackdrop: text("original_backdrop"),
    backdropFilename: text("backdrop_filename"),
    duration: integer("duration"),
},
    (table) => [
        unique("anime_unique_root_folder").on(table.root, table.folder),
    ]
);

export type Anime = typeof Anime.$inferSelect;
export type NewAnime = typeof Anime.$inferInsert;
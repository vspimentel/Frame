import { integer, sqliteTable, text, real, unique } from "drizzle-orm/sqlite-core";

export const Game = sqliteTable("games", {
    id: integer("id").primaryKey({ autoIncrement: true }),
    folder: text("folder"),
    root: text("root"),
    sources: text("sources").default("[]"),
    filesize: integer("filesize"),
    lastPlayed: text("last_played"),
    playtime: integer("playtime").default(0),
    rating: real("rating").default(0),
    platform: text("platform"),
    target: text("target"),
    trackingTitle: text("tracking_title"),
    trackingTarget: text("tracking_target"),
    igdbId: integer("igdb_id"),
    steamId: integer("steam_id"),
    steamGridId: integer("steam_grid_id"),
    title: text("title"),
    overview: text("overview"),
    releaseDate: text("release_date"),
    poster: text("poster"),
    posterFilename: text("poster_filename"),
    originalPoster: text("original_poster"),
    backdrop: text("backdrop"),
    originalBackdrop: text("original_backdrop"),
    backdropFilename: text("backdrop_filename"),
    genres: text("genres"),
    developers: text("developers"),
},
    (table) => [
        unique("game_unique_root_folder").on(table.root, table.folder),
    ]
);

export type Game = typeof Game.$inferSelect;
export type NewGame = typeof Game.$inferInsert;
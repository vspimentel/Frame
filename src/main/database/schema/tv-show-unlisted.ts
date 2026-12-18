import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const TvShowUnlisted = sqliteTable("tv-shows-unlisted", {
    id: integer("id").primaryKey({ autoIncrement: true }),
    tmdbId: integer("tmdb_id"),
    title: text("title"),
    poster: text("poster"),
});

export type TvShowUnlisted = typeof TvShowUnlisted.$inferSelect;
export type NewTvShowUnlisted = typeof TvShowUnlisted.$inferInsert;
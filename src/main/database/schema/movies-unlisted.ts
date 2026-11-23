import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const MovieUnlisted = sqliteTable("movies-unlisted", {
    id: integer("id").primaryKey({ autoIncrement: true }),
    tmbdId: integer("tmdb_id"),
    title: text("title"),
    poster: text("poster"),
});

export type MovieUnlisted = typeof MovieUnlisted.$inferSelect;
export type NewMovieUnlisted = typeof MovieUnlisted.$inferInsert;
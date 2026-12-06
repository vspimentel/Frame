import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const AnimeUnlisted = sqliteTable("anime-unlisted", {
    id: integer("id").primaryKey({ autoIncrement: true }),
    anilistId: integer("anilist_id"),
    title: text("title"),
    poster: text("poster"),
});

export type AnimeUnlisted = typeof AnimeUnlisted.$inferSelect;
export type NewAnimeUnlisted = typeof AnimeUnlisted.$inferInsert;
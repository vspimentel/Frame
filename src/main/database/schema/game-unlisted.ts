import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const GameUnlisted = sqliteTable("games-unlisted", {
    id: integer("id").primaryKey({ autoIncrement: true }),
    igdbId: integer("igdb_id"),
    title: text("title"),
    poster: text("poster"),
});

export type GameUnlisted = typeof GameUnlisted.$inferSelect;
export type NewGameUnlisted = typeof GameUnlisted.$inferInsert;
import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const Episode = sqliteTable("episodes", {
    id: integer("id").primaryKey({ autoIncrement: true }),
    mediaId: integer("media_id").notNull(),
    type: text("type").notNull(),
    filename: text("filename"),
    number: integer("number"),
    title: text("title"),
    duration: integer("duration"),
    thumbnail: text("thumbnail"),
});

export type Episode = typeof Episode.$inferSelect;
export type NewEpisode = typeof Episode.$inferInsert;
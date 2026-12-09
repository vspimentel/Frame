import { integer, sqliteTable, text, real } from "drizzle-orm/sqlite-core";

export const Review = sqliteTable("reviews", {
    id: integer("id").primaryKey({ autoIncrement: true }),
    type: text("type").notNull(),
    mediaId: integer("media_id").notNull(),
    mediaApiId: integer("media_api_id"),
    date: text("date").notNull(),
    rating: real("rating"),
    review: text("review"),
    letterboxdId: text("letterboxd_id"),
    anilistId: integer("anilist_id")
});

export type Review = typeof Review.$inferSelect;
export type NewReview = typeof Review.$inferInsert;
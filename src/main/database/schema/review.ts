import { integer, sqliteTable, text, real } from "drizzle-orm/sqlite-core";

export const Review = sqliteTable("reviews", {
    id: integer("id").primaryKey({ autoIncrement: true }),
    letterboxdId: text("letterboxd_id"),
    mediaId: integer("media_id").notNull(),
    apiId: integer("api_id").notNull(),
    type: text("type").notNull(),
    rating: real("rating"),
    review: text("review"),
    date: text("date").notNull(),
});

export type Review = typeof Review.$inferSelect;
export type NewReview = typeof Review.$inferInsert;
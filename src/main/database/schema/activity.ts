import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { Review } from "./review";

export const Activity = sqliteTable("activities", {
    id: integer("id").primaryKey({ autoIncrement: true }),
    mediaId: integer("media_id").notNull(),
    mediaApiId: integer("media_api_id"),
    kind: text("kind").notNull(),
    category: text("category").notNull(),
    title: text("title").notNull(),
    timestamp: text("timestamp").notNull(),
    duration: integer("duration"),
    letterboxdId: text("letterboxd_id"),
    anilistId: integer("anilist_id"),
    reviewId: integer("review_id").references(() => Review.id, { onDelete: "set null" }),
    episodes: text("episodes"),
});

export type Activity = typeof Activity.$inferSelect;
export type NewActivity = typeof Activity.$inferInsert;
import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { Review } from "./review";

export const Activity = sqliteTable("activities", {
    id: integer("id").primaryKey({ autoIncrement: true }),
    letterboxdId: text("letterboxd_id"),
    mediaId: integer("media_id").notNull(),
    apiId: integer("api_id").notNull(),
    kind: text("kind").notNull(),
    category: text("category").notNull(),
    timestamp: text("timestamp").notNull(),
    title: text("title").notNull(),
    reviewId: integer("review_id").references(() => Review.id, { onDelete: "set null" }),
    duration: integer("duration"),
    //episodeIds: text("episode_ids"),
});

export type Activity = typeof Activity.$inferSelect;
export type NewActivity = typeof Activity.$inferInsert;
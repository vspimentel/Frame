import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const EpisodeGroup = sqliteTable("episode-groups", {
    id: integer("id").primaryKey({ autoIncrement: true }),
    mediaId: integer("media_id").notNull(),
    type: text("type").notNull(),
    title: text("title"),
    number: integer("number"),
    episodes: integer("episodes"),
    episodesWatched: integer("episodes_watched").notNull().default(0),
    status: text("status"),
    repeated: integer("repeated").notNull().default(0),
    mediaApiId: integer("media_api_id"),
});

export type EpisodeGroup = typeof EpisodeGroup.$inferSelect;
export type NewEpisodeGroup = typeof EpisodeGroup.$inferInsert;
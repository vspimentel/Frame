import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { group } from "node:console";
import { EpisodeGroup } from "./episode-groups";

export const Episode = sqliteTable("episodes", {
    id: integer("id").primaryKey({ autoIncrement: true }),
    mediaId: integer("media_id").notNull(),
    type: text("type").notNull(),
    filename: text("filename"),
    filesize: integer("filesize"),
    resolution: text("resolution").default("{}"),
    videoCodec: text("video_codec"),
    audioCodecs: text("audio_codecs").default("[]"),
    audioLanguages: text("audio_languages").default("[]"),
    subtitleLanguages: text("subtitle_languages").default("[]"),
    subtitleFiles: text("subtitle_files").default("[]"),
    ohash: text("ohash"),
    lastPlaytime: integer("last_playtime"),
    lastWatched: text("last_watched"),
    number: integer("number"),
    description: text("description"),
    airDate: text("air-date"),
    title: text("title"),
    duration: integer("duration"),
    thumbnail: text("thumbnail"),
    groupId: integer("group_id"),
});

export type Episode = typeof Episode.$inferSelect;
export type NewEpisode = typeof Episode.$inferInsert;
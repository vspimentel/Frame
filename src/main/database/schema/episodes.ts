import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const Episode = sqliteTable("episodes", {
    id: integer("id").primaryKey({ autoIncrement: true }),
    mediaId: integer("media_id").notNull(),
    type: text("type").notNull(),
    filename: text("filename"),
    filesize: integer("filesize"),
    resolution: text("resolution"),
    videoCodec: text("video_codec"),
    audioCodecs: text("audio_codecs"),
    audioLanguages: text("audio_languages"),
    subtitleLanguages: text("subtitle_languages"),
    subtitleFiles: text("subtitle_files"),
    ohash: text("ohash"),
    lastPlaytime: integer("last_playtime"),
    lastWatched: text("last_watched"),
    number: integer("number"),
    description: text("description"),
    airDate: text("air-date"),
    title: text("title"),
    duration: integer("duration"),
    thumbnail: text("thumbnail"),
});

export type Episode = typeof Episode.$inferSelect;
export type NewEpisode = typeof Episode.$inferInsert;
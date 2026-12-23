
import { Activity, ActivityEpisode, ActivityFilters, ActivityKind } from "../../renderer/types/history";
import { Review } from "../database/schema/review";
import { getPagedActivities } from "../database/services/activity-db-service";
import { getReview } from "../database/services/review-db-service";
import { and, eq } from "drizzle-orm";
import { mediaHandlers } from "../utils/handlers";
import { Media } from "#types/common";

export async function getActivities(page: number, pageSize: number, filters: string): Promise<Activity[]> {
    const parsedFilters = JSON.parse(filters) as ActivityFilters;
    const activityRows = getPagedActivities(page, pageSize, parsedFilters);
    const activities: Activity[] = activityRows.map(row => {
        let media: Media | undefined;

        if (row.category === "movie") {
            media = mediaHandlers.movie.find((m) => and(
                eq(m.id, row.mediaId),
                row.mediaApiId !== row.mediaId ? eq(m.tmdbId, row.mediaApiId!) : undefined
            ));
        } else if (row.category === "anime") {
            media = mediaHandlers.anime.find((m) => and(
                eq(m.id, row.mediaId),
                row.mediaApiId !== row.mediaId ? eq(m.anilistId, row.mediaApiId!) : undefined
            ));
        } else if (row.category === "tv") {
            media = mediaHandlers.tv.find((m) => and(
                eq(m.id, row.mediaId),
                row.mediaApiId !== row.mediaId ? eq(m.tmdbId, row.mediaApiId!) : undefined
            ));
        } else if (row.category === "game") {
            media = mediaHandlers.game.find((m) => and(
                eq(m.id, row.mediaId),
                row.mediaApiId !== row.mediaId ? eq(m.igdbId, row.mediaApiId!) : undefined
            ));
        } else {
            console.error(`Unsupported activity category: ${row.category}`);
            return undefined;
        }

        if (!media) {
            console.error(`Media not found for activity ${row.id}`);
            return undefined;
        }

        const review = row.reviewId ? getReview(eq(Review.id, row.reviewId)) : undefined;
        const episodes = row.episodes ? JSON.parse(row.episodes) as ActivityEpisode[] : undefined;

        return {
            id: row.id,
            media,
            mediaApiId: row.mediaApiId,
            kind: row.kind as ActivityKind,
            category: row.category as Activity["category"],
            title: row.title,
            timestamp: row.timestamp,
            anilistId: row.anilistId,
            letterboxdId: row.letterboxdId,
            duration: row.duration ? row.duration : null,
            review,
            episodes
        } as Activity
    }).filter((a): a is Activity => !!a);

    return activities;
}

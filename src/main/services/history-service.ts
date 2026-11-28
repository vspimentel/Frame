
import { Activity, ActivityFilters } from "../../renderer/types/history";
import { Movie } from "../database/schema/movie";
import { MovieUnlisted } from "../database/schema/movies-unlisted";
import { Review } from "../database/schema/review";
import { getPagedActivities } from "../database/services/activity-db-service";
import { getMovie } from "../database/services/movie-db-service";
import { getMovieUnlisted } from "../database/services/movie-unlisted-db-service";
import { getReview } from "../database/services/review-db-service";
import { and, eq } from "drizzle-orm";
import { mediaHandlers } from "../utils/handlers";


/**
 * Retrieves a list of activities with pagination.
 * @param {number} page - The page number for pagination.
 * @param {number} pageSize - The number of activities to retrieve per page.
 * @returns {Promise<Activity[]>} A promise that resolves to the list of activities.
 */
export async function getActivities(page: number, pageSize: number, filters: string): Promise<Activity[]> {
    const parsedFilters = JSON.parse(filters) as ActivityFilters;
    const activityRows = getPagedActivities(page, pageSize, parsedFilters);
    const activities: Activity[] = activityRows.map(row => {
        const handler = mediaHandlers[row.category as keyof typeof mediaHandlers];

        const media: Movie | MovieUnlisted = handler.find((m) => and(
            eq(m.id, row.mediaId),
            row.mediaApiId ? eq(m.tmbdId, row.mediaApiId) : undefined
        )) as Movie | MovieUnlisted;

        const review = row.reviewId ? getReview(eq(Review.id, row.reviewId)) : undefined;

        return {
            id: row.id,
            media,
            mediaApiId: row.mediaApiId,
            kind: row.kind as Activity["kind"],
            category: row.category as Activity["category"],
            title: row.title,
            timestamp: row.timestamp,
            letterboxdId: row.letterboxdId,
            duration: row.duration ? row.duration : null,
            review,
        }
    })

    return activities;
}

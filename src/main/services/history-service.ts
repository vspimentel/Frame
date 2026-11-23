
import { Activity } from "../../renderer/types/history";
import { Movie } from "../database/schema/movie";
import { MovieUnlisted } from "../database/schema/movies-unlisted";
import { Review } from "../database/schema/review";
import { getPagedActivities } from "../database/services/activity-db-service";
import { getMovieByField } from "../database/services/movie-db-service";
import { getMovieUnlistedByField } from "../database/services/movie-unlisted-db-service";
import { getReviewByField } from "../database/services/review-db-service";

/**
 * Retrieves a list of activities with pagination.
 * @param {number} page - The page number for pagination.
 * @param {number} pageSize - The number of activities to retrieve per page.
 * @returns {Promise<Activity[]>} A promise that resolves to the list of activities.
 */
export async function getActivities(page: number, pageSize: number): Promise<Activity[]> {
    const activityRows = getPagedActivities(page, pageSize);
    const activities: Activity[] = activityRows.map(row => {
        const movie: Movie | MovieUnlisted =
            getMovieByField("id", row.mediaId.toString()) as Movie ||
            getMovieUnlistedByField("id", row.mediaId.toString()) as MovieUnlisted;

        const review: Review | undefined = row.reviewId ? getReviewByField("id", row.reviewId.toString()) : undefined;

        return {
            id: row.id,
            letterboxdId: row.letterboxdId,
            kind: row.kind as Activity["kind"],
            category: row.category as Activity["category"],
            media: movie,
            timestamp: row.timestamp,
            review: review,
            duration: row.duration?.toString() ?? undefined
        }
    })

    return activities;
}

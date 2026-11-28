import { eq } from "drizzle-orm";
import { Movie } from "../database/schema/movie";
import { NewReview, Review } from "../database/schema/review";
import { deleteActivity as deleteActivityDB, getActivity, saveActivity, updateActivity } from "../database/services/activity-db-service";
import { getMovie, updateMovie } from "../database/services/movie-db-service";
import { deleteReview, getReview, saveReview, updateReview } from "../database/services/review-db-service";
import { ResultResponse } from "../types/common";
import { mediaHandlers } from "../utils/handlers";
import { Activity } from "../database/schema/activity";

export async function makeLocalReview(reviewInput: string, activityId?: number): Promise<ResultResponse> {
    const parsedReviewInput: NewReview = JSON.parse(reviewInput);
    const movie: Movie | undefined = getMovie(eq(Movie.id, parsedReviewInput.mediaId));

    if (!movie) {
        return { success: false, message: "Movie not found" };
    }

    let review: Review | undefined;
    if (parsedReviewInput.rating && parsedReviewInput.rating > 0) {
        review = saveReview(parsedReviewInput);

    }

    if (review) {
        updateMovie(movie.id, { rating: parsedReviewInput.rating });
    }
    const today = new Date();
    const date = new Date(parsedReviewInput.date);

    let activity: Activity | undefined;
    if (activityId) {
        activity = getActivity(eq(Activity.id, activityId));
        if (activity) updateActivity(activity.id, {
            reviewId: review?.id || null,
        })
    } else {
        activity = saveActivity({
            mediaId: parsedReviewInput.mediaId,
            mediaApiId: movie.tmbdId || movie.id,
            kind: "movie-watched",
            category: "movie",
            title: movie.title || movie.folder!,
            timestamp: today === date ? today.toISOString() : date.toISOString(),
            reviewId: review?.id || null,
        })
    }

    if (!activity) {
        return { success: false, message: "Failed to save activity" };
    }

    return { success: true, message: "Review and activity saved successfully" };
}

export async function updateLocalReview(reviewInput: string): Promise<ResultResponse> {
    const parsedReviewInput: NewReview = JSON.parse(reviewInput);
    const existingReview: Review | undefined = getReview(eq(Review.id, parsedReviewInput.id!));

    if (!existingReview) {
        return { success: false, message: "Review not found" };
    }

    const handlers = mediaHandlers['movie'];
    const review = updateReview(existingReview.id, parsedReviewInput);

    if (!review) {
        return { success: false, message: "Failed to update review" };
    }

    handlers.onReviewSaved(review.mediaId, review.mediaApiId, review.rating || null);

    return { success: true, message: "Review updated successfully" };
}

export async function deleteActivity(activityId: number): Promise<ResultResponse> {
    const activity = getActivity(eq(Activity.id, activityId));

    if (!activity) {
        return { success: false, message: "Activity not found" };
    }

    const handlers = mediaHandlers['movie'];

    try {
        deleteActivityDB(activityId);
        if (activity.reviewId) {
            deleteReview(activity.reviewId);
            handlers.onReviewDeleted(activity.mediaId, activity.mediaApiId);
        }
    } catch (error) {
        return { success: false, message: "Failed to delete activity" };
    }

    return { success: true, message: "Activity deleted successfully" };
}

export async function deleteLocalReview(reviewId: number): Promise<ResultResponse> {
    const review = getReview(eq(Review.id, reviewId));

    if (!review) {
        return { success: false, message: "Review not found" };
    }

    const handlers = mediaHandlers['movie'];
    let media = handlers.find((m) => eq(m.id, review.mediaId));

    if (!media) {
        return { success: false, message: "Associated media not found" };
    }

    try {
        deleteReview(reviewId);
        handlers.onReviewDeleted(review.mediaId, review.mediaApiId);
    } catch (error) {
        return { success: false, message: "Failed to delete review" };
    }

    return { success: true, message: "Review deleted successfully" };
}
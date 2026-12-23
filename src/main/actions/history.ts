import { eq } from "drizzle-orm";
import { NewReview, Review } from "../database/schema/review";
import { deleteActivity as deleteActivityDB, getActivity, saveActivity, updateActivity } from "../database/services/activity-db-service";
import { deleteReview, getReview, saveReview, updateReview } from "../database/services/review-db-service";
import { ResultResponse } from "../types/common";
import { mediaHandlers } from "../utils/handlers";
import { Activity } from "../database/schema/activity";
import { MediaListed } from "#types/common";
import { getLatestListActivity, updateAnilistEntry } from "../services/anime/anilist-auth-service";
import { AnilistActivity } from "../types/anilist";

export async function makeLocalReview(reviewInput: string, activityId?: number, reviewForId?: number): Promise<ResultResponse> {
    const parsedReviewInput: NewReview = JSON.parse(reviewInput);

    const handler = mediaHandlers[parsedReviewInput.type as keyof typeof mediaHandlers];
    const media = handler.find((m) => eq(m.id, parsedReviewInput.mediaId)) as MediaListed;

    if (!media) return { success: false, message: "Media not found" };

    let anilistActivity: AnilistActivity | null = null;

    let review: Review | undefined;
    if (parsedReviewInput.rating && parsedReviewInput.rating > 0) {
        review = saveReview(parsedReviewInput);
        if (reviewForId && parsedReviewInput.type === "anime") {
            await updateAnilistEntry(reviewForId, parsedReviewInput.rating, parsedReviewInput.review || "");
            anilistActivity = await getLatestListActivity();
        }
    }

    if (review) handler.update(media.id, { rating: parsedReviewInput.rating })

    const today = new Date();
    const date = new Date(parsedReviewInput.date);

    const kinds: Record<string, string> = {
        movie: "movie-watched",
        anime: "series-completed",
        tv: "series-completed",
        game: "game-completed"
    }

    let activity: Activity | undefined;
    if (activityId) {
        activity = getActivity(eq(Activity.id, activityId));
        if (activity) updateActivity(activity.id, { reviewId: review?.id || null })
    } else {
        activity = saveActivity({
            mediaId: parsedReviewInput.mediaId,
            mediaApiId: parsedReviewInput.mediaApiId,
            kind: kinds[parsedReviewInput.type],
            category: parsedReviewInput.type,
            title: media.title || media.folder!,
            timestamp: today === date ? today.toISOString() : date.toISOString(),
            reviewId: review?.id || null,
        })
    }

    if (!activity) return { success: false, message: "Failed to save activity" };

    if (anilistActivity) {
        updateActivity(activity.id, {
            anilistId: anilistActivity.id,
        })
    }

    return { success: true, message: "Review and activity saved successfully" };
}

export async function updateLocalReview(reviewInput: string): Promise<ResultResponse> {
    const parsedReviewInput: NewReview = JSON.parse(reviewInput);
    const review: Review | undefined = getReview(eq(Review.id, parsedReviewInput.id!));

    if (!review) return { success: false, message: "Review not found" };

    const handlers = mediaHandlers[review.type as keyof typeof mediaHandlers];
    const newReview = updateReview(review.id, parsedReviewInput);

    if (!newReview) return { success: false, message: "Failed to update review" };

    handlers.onReviewSaved(newReview.mediaId, newReview.mediaApiId, newReview.rating);

    return { success: true, message: "Review updated successfully" };
}

export async function deleteActivity(activityId: number): Promise<ResultResponse> {
    const activity = getActivity(eq(Activity.id, activityId));

    if (!activity) return { success: false, message: "Activity not found" };

    const handlers = mediaHandlers[activity.category as keyof typeof mediaHandlers];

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

    if (!review) return { success: false, message: "Review not found" };

    const handlers = mediaHandlers[review.type as keyof typeof mediaHandlers];
    let media = handlers.find((m) => eq(m.id, review.mediaId));

    if (!media) return { success: false, message: "Associated media not found" };

    try {
        deleteReview(review.id);
        handlers.onReviewDeleted(review.mediaId, review.mediaApiId);
    } catch (error) {
        return { success: false, message: "Failed to delete review" };
    }

    return { success: true, message: "Review deleted successfully" };
}

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Review } from "#types/history";

export function useSaveLocalReview() {
    const client = useQueryClient();

    return useMutation({
        mutationFn: async ({ review, activityId }: { review: Review; activityId?: number }) => {
            const reviewInput = JSON.stringify(review);

            const result = await window.electron.makeLocalReview(reviewInput, activityId);

            if (!result.success) throw new Error(result.message || "Failed to make local review");

            return result;
        },
        onSuccess: async (_result, { review }) => {
            await Promise.all([
                client.invalidateQueries({ queryKey: ["movieDetails", review.mediaId] }),
                client.invalidateQueries({ queryKey: ["movies"] }),
                client.invalidateQueries({ queryKey: ["activities"] }),
            ]);
        }
    });
}
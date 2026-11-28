import { useMutation, useQueryClient } from "@tanstack/react-query";
import { NewReview } from "../../../../../main/database/schema/review";
import { Review } from "#types/history";

/**
 * Provides a mutation hook to update a local review for a movie and invalidate the movies query upon success.
 */
export function useUpdateLocalReview() {
    const client = useQueryClient();

    return useMutation({
        mutationFn: async ({ review }: { review: Review }) => {
            const reviewInput = JSON.stringify({ ...review } as NewReview);

            const result = await window.electron.updateLocalReview(reviewInput);

            if (!result.success) throw new Error(result.message || "Failed to update local review");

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
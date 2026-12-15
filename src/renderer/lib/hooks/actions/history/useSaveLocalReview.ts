import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Review } from "#types/history";

export function useSaveLocalReview() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({ review, activityId, reviewForId }: { type: string; review: Review; activityId?: number, reviewForId?: number }) => {
            const reviewInput = JSON.stringify(review);

            const result = await window.electron.makeLocalReview(reviewInput, activityId, reviewForId);

            if (!result.success) throw new Error(result.message || "Failed to make local review");

            return result;
        },
        onSuccess: async (_result, { type, review }) => {
            if (type === "movie") {
                await queryClient.invalidateQueries({ queryKey: ["movieDetails", review.mediaId] });
                await queryClient.invalidateQueries({ queryKey: ["movies"] });
            } else if (type === "anime") {
                await queryClient.invalidateQueries({ queryKey: ["animeDetails", review.mediaId] });
                await queryClient.invalidateQueries({ queryKey: ["animeList"] });
            } else if (type === "series" || type === "tv") {
                await queryClient.invalidateQueries({ queryKey: ["tvShowDetails", review.mediaId] });
                await queryClient.invalidateQueries({ queryKey: ["tvShowList"] });
            }
            await queryClient.invalidateQueries({ queryKey: ["activities"] });

        }
    });
}

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Review } from "#types/history";

export function useUpdateLocalReview() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({ review }: { type: string; review: Review }) => {
            const reviewInput = JSON.stringify(review);

            const result = await window.electron.updateLocalReview(reviewInput);

            if (!result.success) throw new Error(result.message || "Failed to update local review");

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

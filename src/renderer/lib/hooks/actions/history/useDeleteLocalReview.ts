import { Review } from "#types/history";
import { useMutation, useQueryClient } from "@tanstack/react-query";

export function useDeleteLocalReview() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({ review }: { type: string; review: Review }) => {
            const result = await window.electron.deleteLocalReview(review.id);

            if (!result.success) throw new Error(result.message || "Failed to delete local review");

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

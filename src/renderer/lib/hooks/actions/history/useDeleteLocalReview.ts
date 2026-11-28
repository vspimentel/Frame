import { Review } from "#types/history";
import { useMutation, useQueryClient } from "@tanstack/react-query";

export function useDeleteLocalReview() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({ review }: { review: Review }) => {
            const result = await window.electron.deleteLocalReview(review.id);

            if (!result.success) throw new Error(result.message || "Failed to delete local review");

            return result;
        },
        onSuccess: async (_result, { review }) => {
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: ["movieDetails", review.mediaId] }),
                queryClient.invalidateQueries({ queryKey: ["movies"] }),
                queryClient.invalidateQueries({ queryKey: ["activities"] }),
            ]);
        }
    });
}
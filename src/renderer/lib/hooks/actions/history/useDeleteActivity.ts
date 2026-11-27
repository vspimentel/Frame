import { Review } from "#types/common";
import { Activity } from "#types/history";
import { useMutation, useQueryClient } from "@tanstack/react-query";

export function useDeleteActivity() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({ activity }: { activity: Activity }) => {
            const result = await window.electron.deleteActivity(activity.id);

            if (!result.success) throw new Error(result.message || "Failed to delete activity");

            return result;
        },
        onSuccess: async (_result, { activity }) => {
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: ["movieDetails", activity.media.id] }),
                queryClient.invalidateQueries({ queryKey: ["movies"] }),
                queryClient.invalidateQueries({ queryKey: ["activities"] }),
            ]);
        }
    });
}
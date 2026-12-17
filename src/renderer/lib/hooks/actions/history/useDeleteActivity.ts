import { Activity } from "#types/history";
import { useMutation, useQueryClient } from "@tanstack/react-query";

export function useDeleteActivity() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({ activity }: { type: string; activity: Activity }) => {
            const result = await window.electron.deleteActivity(activity.id);

            if (!result.success) throw new Error(result.message || "Failed to delete activity");

            return result;
        },
        onSuccess: async (_result, { type, activity }) => {
            if (type === "movie") {
                await queryClient.invalidateQueries({ queryKey: ["movieDetails", activity.media.id] });
                await queryClient.invalidateQueries({ queryKey: ["movies"] });
            } else if (type === "anime") {
                await queryClient.invalidateQueries({ queryKey: ["animeDetails", activity.media.id] });
                await queryClient.invalidateQueries({ queryKey: ["animeList"] });
            } else if (type === "tv") {
                await queryClient.invalidateQueries({ queryKey: ["tvShowDetails", activity.media.id] });
                await queryClient.invalidateQueries({ queryKey: ["tvShows"] });
            }
            await queryClient.invalidateQueries({ queryKey: ["activities"] });
        }
    });
}
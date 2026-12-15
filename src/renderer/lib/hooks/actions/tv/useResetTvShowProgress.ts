import { useMutation, useQueryClient } from "@tanstack/react-query";

export function useResetTvShowProgress() {
    const client = useQueryClient();
    return useMutation({
        mutationFn: async ({ tvShowId, season, episode }: { tvShowId: number, season: number, episode: number }) => {
            const result = await window.electron.resetTvShowProgress(tvShowId, season, episode);
            if (!result.success) throw new Error(result.message || "Failed to reset TV show progress.");
            return result;
        },
        onSuccess: (_result, { tvShowId }) => {
            void client.invalidateQueries({ queryKey: ["tvShowDetails", tvShowId] });
            void client.invalidateQueries({ queryKey: ["tvShows"] });
        },
    });
}

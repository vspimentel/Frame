import { useMutation, useQueryClient } from "@tanstack/react-query";

export function useChangeTvShow() {
    const client = useQueryClient();

    return useMutation({
        mutationFn: async ({ tvShowId, tmdbId }: { tvShowId: number; tmdbId: number }) => {
            const result = await window.electron.changeTvShow(tvShowId, tmdbId);

            if (!result.success) throw new Error(result.message || "Failed to change tv show");

            return result;
        },
        onSuccess: async (_result, { tvShowId }) => {
            await Promise.all([
                client.invalidateQueries({ queryKey: ["tvShows"] }),
                client.invalidateQueries({ queryKey: ["tvShowDetails", tvShowId] }),
            ]);
        }
    });
}
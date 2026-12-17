import { useMutation, useQueryClient } from "@tanstack/react-query";

export function useCreateTvShowEpisodeGroup() {
    const client = useQueryClient();

    return useMutation({
        mutationFn: async ({ tvShowId, data }: { tvShowId: number; data: string }) => {
            const result = await window.electron.createTvShowEpisodeGroup(tvShowId, data);

            if (!result.success) throw new Error(result.message || "Failed to create tv show episode group");

            return result;
        },
        onSuccess: async (_result, { tvShowId }) => {
            await Promise.all([
                client.invalidateQueries({ queryKey: ["tvShowDetails", tvShowId] }),
                client.invalidateQueries({ queryKey: ["tvShowLEpisodes", tvShowId] }),
            ]);
        }
    });
}
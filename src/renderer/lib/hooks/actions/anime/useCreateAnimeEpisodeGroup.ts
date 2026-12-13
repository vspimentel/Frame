import { useMutation, useQueryClient } from "@tanstack/react-query";

export function useCreateAnimeEpisodeGroup() {
    const client = useQueryClient();

    return useMutation({
        mutationFn: async ({ animeId, data }: { animeId: number; data: string }) => {
            const result = await window.electron.createAnimeEpisodeGroup(animeId, data);

            if (!result.success) throw new Error(result.message || "Failed to create anime episode group");

            return result;
        },
        onSuccess: async (_result, { animeId }) => {
            await Promise.all([
                client.invalidateQueries({ queryKey: ["animeDetails", animeId] }),
                client.invalidateQueries({ queryKey: ["animeEpisodes", animeId] }),
            ]);
        }
    });
}
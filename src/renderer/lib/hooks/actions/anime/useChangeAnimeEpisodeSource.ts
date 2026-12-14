import { useMutation, useQueryClient } from "@tanstack/react-query";

export function useChangeAnimeEpisodeSource() {
    const client = useQueryClient();

    return useMutation({
        mutationFn: async ({ animeId, data }: { animeId: number; data: string }) => {
            const result = await window.electron.changeAnimeEpisodeSource(animeId, data);

            if (!result.success) throw new Error(result.message || "Failed to change anime episode source");

            return result;
        },
        onSuccess: async (_result, { animeId }) => {
            console.log(`Successfully changed anime episode source for animeId: ${animeId}`);
            await Promise.all([
                client.invalidateQueries({ queryKey: ["animeList"] }),
                client.invalidateQueries({ queryKey: ["animeDetails", animeId] }),
                client.invalidateQueries({ queryKey: ["animeEpisodes", animeId] }),
            ]);
        }
    });
}
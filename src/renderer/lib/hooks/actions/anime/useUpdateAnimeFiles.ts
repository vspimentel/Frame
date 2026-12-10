import { useMutation, useQueryClient } from "@tanstack/react-query";

export function useUpdateAnimeFiles() {
    const client = useQueryClient();

    return useMutation({
        mutationFn: async ({ animeId }: { animeId: number; }) => {
            const result = await window.electron.updateAnimeFiles(animeId);

            if (!result.success) throw new Error(result.message || "Failed to update anime files");

            return result;
        },
        onSuccess: (_result, { animeId }) => {
            client.invalidateQueries({ queryKey: ["animeList"] })
            client.invalidateQueries({ queryKey: ["animeDetails", animeId] })
            client.invalidateQueries({ queryKey: ["animeEpisodes", animeId] })
        },
        onError: (error, { animeId }) => {
            client.invalidateQueries({ queryKey: ["animeList"] })
            client.invalidateQueries({ queryKey: ["animeDetails", animeId] })
            client.invalidateQueries({ queryKey: ["animeEpisodes", animeId] })
        }
    });
}
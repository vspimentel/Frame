import { useMutation, useQueryClient } from "@tanstack/react-query";

export function useChangeAnime() {
    const client = useQueryClient();

    return useMutation({
        mutationFn: async ({ animeId, anilistId }: { animeId: number; anilistId: number }) => {
            const result = await window.electron.changeAnime(animeId, anilistId);

            if (!result.success) throw new Error(result.message || "Failed to change anime");

            return result;
        },
        onSuccess: async (_result, { animeId }) => {
            await Promise.all([
                client.invalidateQueries({ queryKey: ["animeList"] }),
                client.invalidateQueries({ queryKey: ["animeDetails", animeId] }),
            ]);
        }
    });
}
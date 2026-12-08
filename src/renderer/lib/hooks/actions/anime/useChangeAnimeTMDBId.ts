import { useMutation, useQueryClient } from "@tanstack/react-query";

export function useChangeAnimeTMDBId() {
    const client = useQueryClient();

    return useMutation({
        mutationFn: async ({ animeId, tmdbId, title, type }: { animeId: number; tmdbId: number, title: string, type: string }) => {
            const result = await window.electron.changeAnimeTMDBId(animeId, tmdbId, title, type);

            if (!result.success) throw new Error(result.message || "Failed to change anime TMDB ID");

            return result;
        },
        onSuccess: async (_result, { animeId }) => {
            await Promise.all([
                client.invalidateQueries({ queryKey: ["animeList"] }),
                client.invalidateQueries({ queryKey: ["animeDetails", animeId] }),
                client.invalidateQueries({ queryKey: ["animeImages"] }),
            ]);
        }
    });
}

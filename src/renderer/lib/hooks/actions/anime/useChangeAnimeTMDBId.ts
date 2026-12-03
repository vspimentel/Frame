import { useMutation, useQueryClient } from "@tanstack/react-query";

export function useChangeAnimeTMDBId() {
    const client = useQueryClient();

    return useMutation({
        mutationFn: async ({ animeId, tmdbId, title }: { animeId: number; tmdbId: number, title: string }) => {
            const result = await window.electron.changeAnimeTMDBId(animeId, tmdbId, title);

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

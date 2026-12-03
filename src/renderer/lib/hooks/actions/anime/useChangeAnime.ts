import { useMutation, useQueryClient } from "@tanstack/react-query";

export function useChangeAnime() {
    const client = useQueryClient();

    return useMutation({
        mutationFn: async ({ animeId, kitsuId }: { animeId: number; kitsuId: number }) => {
            const result = await window.electron.changeAnime(animeId, kitsuId);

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
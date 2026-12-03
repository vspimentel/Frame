import { useMutation, useQueryClient } from "@tanstack/react-query";

export function useChangeAnimeImage() {
    const client = useQueryClient();

    return useMutation({
        mutationFn: async ({ animeId, imagePath, type }: { animeId: number; imagePath: string; type: "poster" | "backdrop" }) => {
            const result = await window.electron.changeAnimeImage(animeId, imagePath, type);
            if (!result.success) throw new Error(result.message || "Failed to change anime image");
            return result;
        },
        onSuccess: (_result, { animeId }) => {
            client.invalidateQueries({ queryKey: ["animeList"] });
            client.invalidateQueries({ queryKey: ["animeDetails", animeId] });
        },
    });
}

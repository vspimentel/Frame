import { useMutation, useQueryClient } from "@tanstack/react-query";

export function useSelectLocalAnimeImage() {
    const client = useQueryClient();

    return useMutation({
        mutationFn: async ({ animeId, image, type }: { animeId: number; image: File; type: "poster" | "backdrop" }) => {
            const result = await window.electron.selectLocalAnimeImage(animeId, image, type);
            if (!result.success) throw new Error(result.message || "Failed to add local anime image");
            return result;
        },
        onSuccess: (_result, { animeId }) => {
            client.invalidateQueries({ queryKey: ["animeList"] });
            client.invalidateQueries({ queryKey: ["animeDetails", animeId] });
        },
    });
}

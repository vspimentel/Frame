import { useMutation, useQueryClient } from "@tanstack/react-query";

export function useAddAnimeFolder() {
    const client = useQueryClient();

    const { mutateAsync, isPending } = useMutation({
        mutationFn: async ({ animeId, folderPath }: { animeId: number; folderPath: string }) => {
            const result = await window.electron.addAnimeFolder(animeId, folderPath);

            if (!result.success) throw new Error(result.message || "Failed to add folder");

            return result;
        },
        onSuccess: (_result, { animeId }) => {
            client.invalidateQueries({ queryKey: ["animeList"] })
            client.invalidateQueries({ queryKey: ["animeDetails", animeId] })
        }
    });

    return { mutateAsync, isPending };
}
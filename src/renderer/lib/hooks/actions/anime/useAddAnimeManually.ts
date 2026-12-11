import { useMutation, useQueryClient } from "@tanstack/react-query";

export function useAddAnimeManually() {
    const client = useQueryClient();

    const { mutateAsync, isPending } = useMutation({
        mutationFn: async ({ anilistId, folderPath }: { anilistId: number; folderPath?: string }) => {
            const result = await window.electron.addAnimeManually(anilistId, folderPath);

            if (!result.success) throw new Error(result.message || "Failed to add anime");

            return result;
        },
        onSuccess: (_result) => {
            client.invalidateQueries({ queryKey: ["animeList"] })
            client.invalidateQueries({ queryKey: ["counts"] })
        }
    });

    return { mutateAsync, isPending };
}
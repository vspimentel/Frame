import { useMutation, useQueryClient } from "@tanstack/react-query";

export function useRemoveAnimeEntry() {
    const client = useQueryClient();

    const { mutateAsync, isPending } = useMutation({
        mutationFn: async ({ animeId }: { animeId: number }) => {
            const result = await window.electron.removeAnimeEntry(animeId);

            if (!result.success) throw new Error(result.message || "Failed to remove anime entry");

            return result;
        },
        onSuccess: (_result) => {
            client.invalidateQueries({ queryKey: ["animeList"] })
            client.invalidateQueries({ queryKey: ["activities"] })
        }
    });

    return { mutateAsync, isPending };
}
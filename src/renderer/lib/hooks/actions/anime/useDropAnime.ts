import { useMutation, useQueryClient } from "@tanstack/react-query";

export function useDropAnime() {
    const queryClient = useQueryClient();

    const { mutateAsync, isPending } = useMutation({
        mutationFn: async ({ animeId, groupId }: { animeId: number; groupId?: number }) => {
            return await window.electron.dropAnime(animeId, groupId);
        },
        onSuccess: (_result, { animeId }) => {
            queryClient.invalidateQueries({ queryKey: ["animeList"] });
            queryClient.invalidateQueries({ queryKey: ["animeDetails", animeId] });
        }
    })

    return { mutateAsync, isPending }
}
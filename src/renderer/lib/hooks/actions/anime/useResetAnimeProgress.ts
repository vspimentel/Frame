import { useMutation, useQueryClient } from "@tanstack/react-query";

export function useResetAnimeProgress() {
    const queryClient = useQueryClient();

    const { mutateAsync, isPending } = useMutation({
        mutationFn: async ({ animeId, episode, groupId }: { animeId: number; episode: number; groupId?: number }) => {
            return await window.electron.resetAnimeProgress(animeId, episode, groupId);
        },
        onSuccess: (_result, { animeId }) => {
            queryClient.invalidateQueries({ queryKey: ["animeList"] });
            queryClient.invalidateQueries({ queryKey: ["animeDetails", animeId] });
        }
    })

    return { mutateAsync, isPending }
}
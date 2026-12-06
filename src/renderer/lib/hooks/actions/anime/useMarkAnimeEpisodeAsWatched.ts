import { useMutation, useQueryClient } from "@tanstack/react-query";

export function useMarkAnimeEpisodeAsWatched() {
    const queryClient = useQueryClient();

    const { mutateAsync, isPending } = useMutation({
        mutationFn: async ({ animeId, episodeId }: { animeId: number; episodeId: number }) => {
            const imported = await window.electron.markAnimeEpisodeAsWatched(animeId, episodeId);
            return imported;
        },
        onSuccess: (_result, { animeId }) => {
            queryClient.invalidateQueries({ queryKey: ["animeList"] });
            queryClient.invalidateQueries({ queryKey: ["animeDetails", animeId] });
            queryClient.invalidateQueries({ queryKey: ["activities"] });
        }
    })

    return { mutateAsync, isPending }
}
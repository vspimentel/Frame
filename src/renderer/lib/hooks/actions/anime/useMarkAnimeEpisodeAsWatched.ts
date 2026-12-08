import { useMutation, useQueryClient } from "@tanstack/react-query";

export function useMarkAnimeEpisodeAsWatched() {
    const queryClient = useQueryClient();

    const { mutateAsync, isPending } = useMutation({
        mutationFn: async ({ animeId, episodeId, tracking }: { animeId: number; episodeId: number; tracking: boolean }) => {
            return await window.electron.markAnimeEpisodeAsWatched(animeId, episodeId, tracking);
        },
        onSuccess: (_result, { animeId }) => {
            queryClient.invalidateQueries({ queryKey: ["animeList"] });
            queryClient.invalidateQueries({ queryKey: ["animeDetails", animeId] });
            queryClient.invalidateQueries({ queryKey: ["activities"] });
            queryClient.invalidateQueries({ queryKey: ["animeEpisodes", animeId] });
        }
    })

    return { mutateAsync, isPending }
}
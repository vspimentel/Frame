import { useMutation, useQueryClient } from "@tanstack/react-query";

export function useMarkTvShowEpisodeAsWatched() {
    const queryClient = useQueryClient();

    const { mutateAsync, isPending } = useMutation({
        mutationFn: async ({ episodeId, tracking }: { tvShowId: number; episodeId: number; tracking: boolean }) => {
            return await window.electron.markTvShowEpisodeAsWatched(episodeId, tracking);
        },
        onSuccess: (_result, { tvShowId }) => {
            queryClient.invalidateQueries({ queryKey: ["tvShows"] });
            queryClient.invalidateQueries({ queryKey: ["tvShowDetails", tvShowId] });
            queryClient.invalidateQueries({ queryKey: ["activities"] });
            queryClient.invalidateQueries({ queryKey: ["tvShowLEpisodes", tvShowId] });
        }
    })

    return { mutateAsync, isPending }
}
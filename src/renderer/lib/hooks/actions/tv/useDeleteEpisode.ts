import { useMutation, useQueryClient } from "@tanstack/react-query";

export function useDeleteEpisode() {
    const queryClient = useQueryClient();

    const { mutateAsync, isPending } = useMutation({
        mutationFn: async ({ episodeId }: { mediaId: number; type: string; episodeId: number; }) => {
            const result = await window.electron.deleteEpisode(episodeId);

            if (!result.success) throw new Error(result.message || "Failed to delete episode file");

            return result;
        },
        onSuccess: async (_result, { mediaId, type }) => {
            if (type === "movie") {
                await queryClient.invalidateQueries({ queryKey: ["movieDetails", mediaId] });
            } else if (type === "anime") {
                await queryClient.invalidateQueries({ queryKey: ["animeEpisodes", mediaId] });
                await queryClient.invalidateQueries({ queryKey: ["animeDetails", mediaId] });
            } else if (type === "tv") {
                await queryClient.invalidateQueries({ queryKey: ["tvShowDetails", mediaId] });
                await queryClient.invalidateQueries({ queryKey: ["tvShowSeasonEpisodes", mediaId] });
            }
        }
    });

    return { mutateAsync, isPending };
}
import { useMutation, useQueryClient } from "@tanstack/react-query";

export function useSelectLocalThumbnail() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({ mediaId, type, image, episodeId }: { mediaId: number; type: string; image: File; episodeId?: number }) => {
            const result = await window.electron.selectLocalThumbnail(mediaId, type, image, episodeId);
            if (!result.success) throw new Error(result.message || "Failed to save local thumbnail");
            return result;
        },
        onSuccess: async (_result, { mediaId, type }) => {
            if (type === "movie") await queryClient.invalidateQueries({ queryKey: ["movieDetails", mediaId] });
            else if (type === "anime") await queryClient.invalidateQueries({ queryKey: ["animeEpisodes", mediaId] });
            else if (type === "tv") await queryClient.invalidateQueries({ queryKey: ["tvShowSeasonEpisodes", mediaId] });
        },
    });
}

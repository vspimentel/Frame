import { useMutation, useQueryClient } from "@tanstack/react-query";

export function useSaveThumbnail() {
    const queryClient = useQueryClient();

    const { mutateAsync, isPending } = useMutation({
        mutationFn: async ({ mediaId, type, seconds, episodeId }: { mediaId: number; type: string; seconds: number; episodeId?: number }) => {
            const result = await window.electron.saveThumbnail(mediaId, type, seconds, episodeId);

            if (!result.success) throw new Error(result.message || "Failed to save thumbnail");

            return result;
        },
        onSuccess: async (_result, { mediaId, type }) => {
            if (type === "movie") {
                await Promise.all([
                    queryClient.invalidateQueries({ queryKey: ["movieDetails", mediaId] }),
                ]);
            } else if (type === "anime") {
                await Promise.all([
                    queryClient.invalidateQueries({ queryKey: ["animeEpisodes", mediaId] }),
                ]);
            }
        }
    });

    return { mutateAsync, isPending };
}
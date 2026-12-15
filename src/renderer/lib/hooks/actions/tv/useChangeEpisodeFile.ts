import { useMutation, useQueryClient } from "@tanstack/react-query";

export function useChangeEpisodeFile() {
    const queryClient = useQueryClient();

    const { mutateAsync, isPending } = useMutation({
        mutationFn: async ({ episodeId, file }: { mediaId: number; type: string; episodeId: number; file: File }) => {
            const result = await window.electron.changeEpisodeFile(episodeId, file);

            if (!result.success) throw new Error(result.message || "Failed to change episode file");

            return result;
        },
        onSuccess: async (_result, { mediaId, type }) => {
            if (type === "movie") await queryClient.invalidateQueries({ queryKey: ["movieDetails", mediaId] });
            else if (type === "anime") await queryClient.invalidateQueries({ queryKey: ["animeEpisodes", mediaId] });
            else if (type === "tv") await queryClient.invalidateQueries({ queryKey: ["tvShowSeasonEpisodes", mediaId] });
        }
    });

    return { mutateAsync, isPending };
}
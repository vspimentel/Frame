import { useMutation, useQueryClient } from "@tanstack/react-query";

export function useAddSubtitleFile() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({ mediaId, type, subtitleFile }: { mediaId: number; type: string; subtitleFile: File }) => {
            const result = await window.electron.addSubtitleFile(mediaId, type, subtitleFile);

            if (!result.success) throw new Error(result.message || "Failed to add subtitle file");

            return result;
        },
        onSuccess: async (_result, { mediaId, type }) => {
            if (type === "movie") {
                await Promise.all([
                    queryClient.invalidateQueries({ queryKey: [`movieDetails`, mediaId] }),
                ]);
            } else if (type === "anime") {
                await Promise.all([
                    queryClient.invalidateQueries({ queryKey: [`animeDetails`, mediaId] }),
                    queryClient.invalidateQueries({ queryKey: [`animeEpisodes`, mediaId] }),
                ]);
            } else if (type === "tv") {
                await queryClient.invalidateQueries({ queryKey: ["tvShowDetails", mediaId] });
                await queryClient.invalidateQueries({ queryKey: ["tvShowLEpisodes", mediaId] });
            }
        }
    });
}

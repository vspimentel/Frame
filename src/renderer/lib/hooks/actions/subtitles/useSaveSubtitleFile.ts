import { useMutation, useQueryClient } from "@tanstack/react-query";

export function usSaveSubtitleFile() {
    const queryClient = useQueryClient();

    const { mutateAsync, isPending } = useMutation({
        mutationFn: async ({ mediaId, type, subtitleFileId, subtitleFileName }: { mediaId: number; type: string; subtitleFileId: number; subtitleFileName: string }) => {
            const result = await window.electron.saveSubtitleFile(mediaId, type, subtitleFileId, subtitleFileName);

            if (!result.success) throw new Error(result.message || "Failed to save subtitle file");

            return result;
        },
        onSuccess: async (_result, { mediaId, type }) => {
            if (type === "movie") {
                await Promise.all([
                    queryClient.invalidateQueries({ queryKey: ["movies"] }),
                    queryClient.invalidateQueries({ queryKey: ["movieDetails", mediaId] }),
                ]);
            } else if (type === "anime") {
                await Promise.all([
                    queryClient.invalidateQueries({ queryKey: ["animeList"] }),
                    queryClient.invalidateQueries({ queryKey: ["animeDetails", mediaId] }),
                ]);
            } else if (type === "tv") {
                await Promise.all([
                    queryClient.invalidateQueries({ queryKey: ["tvShows"] }),
                    queryClient.invalidateQueries({ queryKey: ["tvShowDetails", mediaId] }),
                ]);
            }
        }
    });

    return { mutateAsync, isPending };
}
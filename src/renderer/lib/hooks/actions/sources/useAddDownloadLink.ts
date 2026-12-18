import { useMutation, useQueryClient } from "@tanstack/react-query";

export function useAddDownloadLink() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({ mediaId, type, link }: { mediaId: number; type: string; link: string }) => {
            const result = await window.electron.addDownloadLink(mediaId, type, link);

            if (!result.success) throw new Error(result.message || "Failed to add download link");

            return result;
        },
        onSuccess: async (_result, { mediaId, type }) => {
            if (type === "movie") {
                await queryClient.invalidateQueries({ queryKey: [`movieDetails`, mediaId] });
            } else if (type === "anime") {
                await queryClient.invalidateQueries({ queryKey: [`animeDetails`, mediaId] });
            } else if (type === "tv") {
                await queryClient.invalidateQueries({ queryKey: [`tvShowDetails`, mediaId] });
            }
        }
    });
}

import { useMutation, useQueryClient } from "@tanstack/react-query";

export function useAddTorrentFile() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({ mediaId, type, torrentFile }: { mediaId: number; type: string; torrentFile: File }) => {
            const result = await window.electron.addTorrentFile(mediaId, type, torrentFile);

            if (!result.success) throw new Error(result.message || "Failed to add torrent file");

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

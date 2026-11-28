import { useMutation, useQueryClient } from "@tanstack/react-query";

export function useAddTorrentFile() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({ movieId, torrentFile }: { movieId: number; torrentFile: File }) => {
            const result = await window.electron.addTorrentFile(movieId, torrentFile);

            if (!result.success) throw new Error(result.message || "Failed to add torrent file");

            return result;
        },
        onSuccess: async (_result, { movieId }) => {
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: ["movieDetails", movieId] }),
            ]);
        }
    });
}
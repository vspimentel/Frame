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
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: [type === "tv" ? "tvShowDetails" : `${type}Details`, mediaId] }),
            ]);
        }
    });
}

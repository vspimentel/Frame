import { useMutation, useQueryClient } from "@tanstack/react-query";

export function useCalculateHash() {
    const client = useQueryClient();

    const { mutateAsync, isPending } = useMutation({
        mutationFn: async ({ mediaId, type }: { mediaId: number, type: string }) => {
            const result = await window.electron.calculateHash(mediaId, type);

            if (!result.success) throw new Error(result.message || "Failed to calculate movie hash");

            return result;
        },
        onSuccess: (_result, { mediaId, type }) => {
            if (type === "movie") {
                client.invalidateQueries({ queryKey: ["movieDetails", mediaId] })
            } else if (type === "episode") {
                client.invalidateQueries({ queryKey: ["tvShowLEpisodes", mediaId] })
                client.invalidateQueries({ queryKey: ["animeEpisodes", mediaId] })
            }
        }
    });

    return { mutateAsync, isPending };
}
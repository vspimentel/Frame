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
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: [type === "tv" ? "tvShowDetails" : `${type}Details`, mediaId] }),
            ]);
        }
    });
}

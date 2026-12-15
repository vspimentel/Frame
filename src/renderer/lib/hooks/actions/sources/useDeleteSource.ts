import { useMutation, useQueryClient } from "@tanstack/react-query";

export function useDeleteSource() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({ mediaId, type, sourceType, sourceValue }: { mediaId: number; type: string; sourceType: string; sourceValue: string }) => {
            const result = await window.electron.deleteSource(mediaId, type, sourceType, sourceValue);

            if (!result.success) throw new Error(result.message || "Failed to delete source");

            return result;
        },
        onSuccess: async (_result, { mediaId, type }) => {
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: [type === "tv" ? "tvShowDetails" : `${type}Details`, mediaId] }),
            ]);
        }
    });
}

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

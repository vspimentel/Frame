import { useMutation, useQueryClient } from "@tanstack/react-query";

export function useAddTvShowManually() {
    const client = useQueryClient();
    const mutation = useMutation({
        mutationFn: async ({ tmdbId, folderPath }: { tmdbId: number; folderPath?: string }) => {
            const result = await window.electron.addTvShowManually(tmdbId, folderPath);
            if (!result.success) throw new Error(result.message || "Failed to add TV show.");
            return result;
        },
        onSuccess: () => {
            void client.invalidateQueries({ queryKey: ["tvShows"] });
            void client.invalidateQueries({ queryKey: ["counts"] });
        },
    });
    return { mutateAsync: mutation.mutateAsync, isPending: mutation.isPending };
}

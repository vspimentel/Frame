import { useMutation, useQueryClient } from "@tanstack/react-query";

export function useRemoveTvShowEntry() {
    const client = useQueryClient();
    const mutation = useMutation({
        mutationFn: async ({ tvShowId }: { tvShowId: number }) => {
            const result = await window.electron.removeTvShowEntry(tvShowId);
            if (!result.success) throw new Error(result.message || "Failed to remove TV show.");
            return result;
        },
        onSuccess: () => {
            void client.invalidateQueries({ queryKey: ["tvShows"] });
            void client.invalidateQueries({ queryKey: ["counts"] });
        },
    });
    return { mutateAsync: mutation.mutateAsync, isPending: mutation.isPending };
}

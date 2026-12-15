import { useMutation, useQueryClient } from "@tanstack/react-query";

export function useUpdateTvShowFiles() {
    const client = useQueryClient();
    return useMutation({
        mutationFn: async ({ tvShowId }: { tvShowId: number }) => {
            const result = await window.electron.updateTvShowFiles(tvShowId);
            if (!result.success) throw new Error(result.message || "Failed to update TV show files.");
            return result;
        },
        onSuccess: (_result, { tvShowId }) => {
            void client.invalidateQueries({ queryKey: ["tvShowDetails", tvShowId] });
            void client.invalidateQueries({ queryKey: ["tvShows"] });
        },
    });
}

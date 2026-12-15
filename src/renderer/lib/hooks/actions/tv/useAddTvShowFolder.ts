import { useMutation, useQueryClient } from "@tanstack/react-query";

export function useAddTvShowFolder() {
    const client = useQueryClient();
    const mutation = useMutation({
        mutationFn: async ({ tvShowId, folderPath }: { tvShowId: number; folderPath: string }) => {
            const result = await window.electron.addTvShowFolder(tvShowId, folderPath);
            if (!result.success) throw new Error(result.message || "Failed to add TV show folder.");
            return result;
        },
        onSuccess: (_result, { tvShowId }) => {
            void client.invalidateQueries({ queryKey: ["tvShows"] });
            void client.invalidateQueries({ queryKey: ["tvShowDetails", tvShowId] });
        },
    });
    return { mutateAsync: mutation.mutateAsync, isPending: mutation.isPending };
}

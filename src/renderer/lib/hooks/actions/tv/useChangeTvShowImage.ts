import { useMutation, useQueryClient } from "@tanstack/react-query";

export function useChangeTvShowImage() {
    const client = useQueryClient();
    return useMutation({
        mutationFn: async ({ tvShowId, imagePath, type }: { tvShowId: number; imagePath: string; type: string }) => {
            const result = await window.electron.changeTvShowImage(tvShowId, imagePath, type);

            if (!result.success) throw new Error(result.message || "Failed to change TV show image.");

            return result;
        },
        onSuccess: (_result, { tvShowId }) => {
            void client.invalidateQueries({ queryKey: ["tvShows"] });
            void client.invalidateQueries({ queryKey: ["tvShowDetails", tvShowId] });
        },
    });
}

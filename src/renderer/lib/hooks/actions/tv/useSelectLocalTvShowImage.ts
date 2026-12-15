import { useMutation, useQueryClient } from "@tanstack/react-query";

export function useSelectLocalTvShowImage() {
    const client = useQueryClient();
    return useMutation({
        mutationFn: async ({ tvShowId, image, type }: { tvShowId: number; image: File; type: string }) => {
            const result = await window.electron.selectLocalTvShowImage(tvShowId, image, type);

            if (!result.success) throw new Error(result.message || "Failed to select local TV show image.");

            return result;
        },
        onSuccess: (_result, { tvShowId }) => {
            void client.invalidateQueries({ queryKey: ["tvShows"] });
            void client.invalidateQueries({ queryKey: ["tvShowDetails", tvShowId] });
        },
    });
}

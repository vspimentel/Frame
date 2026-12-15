import { useMutation, useQueryClient } from "@tanstack/react-query";

export function useChangeMovieImage() {
    const client = useQueryClient();

    return useMutation({
        mutationFn: async ({ movieId, imagePath, type }: { movieId: number; imagePath: string, type: string }) => {
            const result = await window.electron.changeMovieImage(movieId, imagePath, type);

            if (!result.success) throw new Error(result.message || "Failed to change movie image");

            return result;
        },
        onSuccess: (_result, { movieId }) => {
            client.invalidateQueries({ queryKey: ["movies"] })
            client.invalidateQueries({ queryKey: ["movieDetails", movieId] })
        }
    });
}
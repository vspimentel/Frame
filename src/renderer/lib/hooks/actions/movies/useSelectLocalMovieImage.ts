import { useMutation, useQueryClient } from "@tanstack/react-query";

export function useSelectLocalMovieImage() {
    const client = useQueryClient();

    return useMutation({
        mutationFn: async ({ movieId, image, type }: { movieId: number; image: File, type: string }) => {
            const result = await window.electron.selectLocalMovieImage(movieId, image, type);

            if (!result.success) throw new Error(result.message || "Failed to add local movie image");

            return result;
        },
        onSuccess: (_result, { movieId }) => {
            client.invalidateQueries({ queryKey: ["movies"] })
            client.invalidateQueries({ queryKey: ["movieDetails", movieId] })
        }
    });
}
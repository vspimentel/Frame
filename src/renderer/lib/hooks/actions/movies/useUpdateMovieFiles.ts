import { useMutation, useQueryClient } from "@tanstack/react-query";

export function useUpdateMovieFiles() {
    const client = useQueryClient();

    return useMutation({
        mutationFn: async ({ movieId }: { movieId: number; }) => {
            const result = await window.electron.updateMovieFiles(movieId);

            if (!result.success) throw new Error(result.message || "Failed to update movie files");

            return result;
        },
        onSuccess: (_result, { movieId }) => {
            client.invalidateQueries({ queryKey: ["movies"] })
            client.invalidateQueries({ queryKey: ["movieDetails", movieId] })
        },
        onError: (error, { movieId }) => {
            client.invalidateQueries({ queryKey: ["movies"] })
            client.invalidateQueries({ queryKey: ["movieDetails", movieId] })
        }
    });
}
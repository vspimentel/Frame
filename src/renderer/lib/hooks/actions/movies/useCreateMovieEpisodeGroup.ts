import { useMutation, useQueryClient } from "@tanstack/react-query";

export function useCreateMovieEpisodeGroup() {
    const client = useQueryClient();

    return useMutation({
        mutationFn: async ({ movieId, data }: { movieId: number; data: string }) => {
            const result = await window.electron.createMovieEpisodeGroup(movieId, data);

            if (!result.success) throw new Error(result.message || "Failed to create movie episode group");

            return result;
        },
        onSuccess: async (_result, { movieId }) => {
            await Promise.all([
                client.invalidateQueries({ queryKey: ["movieDetails", movieId] }),
            ]);
        }
    });
}
import { useMutation, useQueryClient } from "@tanstack/react-query";

export function useChangeMovieFile() {
    const queryClient = useQueryClient();

    const { mutateAsync, isPending } = useMutation({
        mutationFn: async ({ movieId, file }: { movieId: number; file: File }) => {
            const result = await window.electron.changeMovieFile(movieId, file);

            if (!result.success) throw new Error(result.message || "Failed to change movie file");

            return result;
        },
        onSuccess: async (_result, { movieId }) => {
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: ["movieDetails", movieId] }),
            ]);
        }
    });

    return { mutateAsync, isPending };
}
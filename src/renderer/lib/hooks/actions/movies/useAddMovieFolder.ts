import { useMutation, useQueryClient } from "@tanstack/react-query";

export function useAddMovieFolder() {
    const client = useQueryClient();

    const { mutateAsync, isPending } = useMutation({
        mutationFn: async ({ movieId, folderPath }: { movieId: number; folderPath: string }) => {
            const result = await window.electron.addMovieFolder(movieId, folderPath);

            if (!result.success) throw new Error(result.message || "Failed to add folder");

            return result;
        },
        onSuccess: (_result, { movieId }) => {
            client.invalidateQueries({ queryKey: ["movies"] })
            client.invalidateQueries({ queryKey: ["movieDetails", movieId] })
        }
    });

    return { mutateAsync, isPending };
}
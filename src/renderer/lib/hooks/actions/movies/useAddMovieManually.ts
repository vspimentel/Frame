import { useMutation, useQueryClient } from "@tanstack/react-query";

export function useAddMovieManually() {
    const client = useQueryClient();

    const { mutateAsync, isPending } = useMutation({
        mutationFn: async ({ tmdbId, folderPath }: { tmdbId: number; folderPath?: string }) => {
            const result = await window.electron.addMovieManually(tmdbId, folderPath);

            if (!result.success) throw new Error(result.message || "Failed to add movie");

            return result;
        },
        onSuccess: (_result) => {
            client.invalidateQueries({ queryKey: ["movies"] })
            client.invalidateQueries({ queryKey: ["counts"] })
        }
    });

    return { mutateAsync, isPending };
}
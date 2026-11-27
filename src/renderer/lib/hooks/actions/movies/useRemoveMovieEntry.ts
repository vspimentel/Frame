import { useMutation, useQueryClient } from "@tanstack/react-query";

export function useRemoveMovieEntry() {
    const client = useQueryClient();

    const { mutateAsync, isPending } = useMutation({
        mutationFn: async ({ movieId }: { movieId: number }) => {
            const result = await window.electron.removeMovieEntry(movieId);

            if (!result.success) throw new Error(result.message || "Failed to remove movie entry");

            return result;
        },
        onSuccess: (_result, { movieId }) => {
            client.invalidateQueries({ queryKey: ["movies"] })
            client.invalidateQueries({ queryKey: ["activities"] })
        }
    });

    return { mutateAsync, isPending };
}
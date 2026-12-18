import { useMutation, useQueryClient } from "@tanstack/react-query";

export function useRemoveGameEntry() {
    const client = useQueryClient();

    const { mutateAsync, isPending } = useMutation({
        mutationFn: async ({ gameId }: { gameId: number }) => {
            const result = await window.electron.removeGameEntry(gameId);

            if (!result.success) throw new Error(result.message || "Failed to remove game entry");

            return result;
        },
        onSuccess: (_result) => {
            client.invalidateQueries({ queryKey: ["games"] })
            client.invalidateQueries({ queryKey: ["activities"] })
        }
    });

    return { mutateAsync, isPending };
}
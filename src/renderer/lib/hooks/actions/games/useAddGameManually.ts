import { useMutation, useQueryClient } from "@tanstack/react-query";

export function useAddGameManually() {
    const client = useQueryClient();

    const { mutateAsync, isPending } = useMutation({
        mutationFn: async ({ igdbId, folderPath }: { igdbId: number; folderPath?: string }) => {
            const result = await window.electron.addGameManually(igdbId, folderPath);

            if (!result.success) throw new Error(result.message || "Failed to add game");

            return result;
        },
        onSuccess: (_result) => {
            client.invalidateQueries({ queryKey: ["games"] })
            client.invalidateQueries({ queryKey: ["counts"] })
        }
    });

    return { mutateAsync, isPending };
}
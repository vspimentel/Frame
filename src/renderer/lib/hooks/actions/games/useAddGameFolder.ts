import { useMutation, useQueryClient } from "@tanstack/react-query";

export function useAddGameFolder() {
    const client = useQueryClient();

    const { mutateAsync, isPending } = useMutation({
        mutationFn: async ({ gameId, folderPath }: { gameId: number; folderPath: string }) => {
            const result = await window.electron.addGameFolder(gameId, folderPath);

            if (!result.success) throw new Error(result.message || "Failed to add folder");

            return result;
        },
        onSuccess: (_result, { gameId }) => {
            client.invalidateQueries({ queryKey: ["games"] })
            client.invalidateQueries({ queryKey: ["gameDetails", gameId] })
        }
    });

    return { mutateAsync, isPending };
}
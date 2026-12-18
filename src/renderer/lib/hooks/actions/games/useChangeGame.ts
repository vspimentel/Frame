import { useMutation, useQueryClient } from "@tanstack/react-query";

export function useChangeGame() {
    const client = useQueryClient();

    return useMutation({
        mutationFn: async ({ gameId, igdbId }: { gameId: number; igdbId: number }) => {
            const result = await window.electron.changeGame(gameId, igdbId);

            if (!result.success) throw new Error(result.message || "Failed to change game");

            return result;
        },
        onSuccess: async (_result, { gameId }) => {
            await Promise.all([
                client.invalidateQueries({ queryKey: ["games"] }),
                client.invalidateQueries({ queryKey: ["gameDetails", gameId] }),
            ]);
        }
    });
}
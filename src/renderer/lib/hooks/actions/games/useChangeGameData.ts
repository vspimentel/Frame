import { Game } from "#types/game";
import { useMutation, useQueryClient } from "@tanstack/react-query";

export function useChangeGameData() {
    const client = useQueryClient();

    return useMutation({
        mutationFn: async ({ gameId, values }: { gameId: number; values: Partial<Game> }) => {
            const result = await window.electron.changeGameData(gameId, JSON.stringify(values));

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
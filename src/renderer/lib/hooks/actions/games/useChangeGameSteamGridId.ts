import { useMutation, useQueryClient } from "@tanstack/react-query";

export function useChangeGameSteamGridId() {
    const client = useQueryClient();

    return useMutation({
        mutationFn: async ({ gameId, steamGridId }: { gameId: number; steamGridId: number }) => {
            const result = await window.electron.changeSteamGridId(gameId, steamGridId);

            if (!result.success) throw new Error(result.message || "Failed to change game Steam Grid ID");

            return result;
        },
        onSuccess: async (_result, { gameId }) => {
            await Promise.all([
                client.invalidateQueries({ queryKey: ["gameList"] }),
                client.invalidateQueries({ queryKey: ["gameDetails", gameId] }),
                client.invalidateQueries({ queryKey: ["gameImages"] }),
            ]);
        }
    });
}

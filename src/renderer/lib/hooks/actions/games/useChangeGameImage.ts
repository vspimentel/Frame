import { useMutation, useQueryClient } from "@tanstack/react-query";

export function useChangeGameImage() {
    const client = useQueryClient();

    return useMutation({
        mutationFn: async ({ gameId, imagePath, type }: { gameId: number; imagePath: string; type: "poster" | "backdrop" }) => {
            const result = await window.electron.changeGameImage(gameId, imagePath, type);
            if (!result.success) throw new Error(result.message || "Failed to change game image");
            return result;
        },
        onSuccess: (_result, { gameId }) => {
            client.invalidateQueries({ queryKey: ["games"] });
            client.invalidateQueries({ queryKey: ["gameDetails", gameId] });
        },
    });
}

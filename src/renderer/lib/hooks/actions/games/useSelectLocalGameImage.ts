import { useMutation, useQueryClient } from "@tanstack/react-query";

export function useSelectLocalGameImage() {
    const client = useQueryClient();

    return useMutation({
        mutationFn: async ({ gameId, image, type }: { gameId: number; image: File; type: string }) => {
            const result = await window.electron.selectLocalGameImage(gameId, image, type);
            if (!result.success) throw new Error(result.message || "Failed to add local game image");
            return result;
        },
        onSuccess: (_result, { gameId }) => {
            client.invalidateQueries({ queryKey: ["games"] });
            client.invalidateQueries({ queryKey: ["gameDetails", gameId] });
        },
    });
}

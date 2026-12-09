import { useMutation, useQueryClient } from "@tanstack/react-query";

export function useAnilistImport() {
    const queryClient = useQueryClient();

    const { mutateAsync, isPending } = useMutation({
        mutationFn: async () => {
            const imported = await window.electron.importDataFromAnilist();
            return imported;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["animeList"] });
            queryClient.invalidateQueries({ queryKey: ["activities"] });
            queryClient.invalidateQueries({ queryKey: ["animeDetails"] });
        }
    })

    return { mutateAsync, isPending }
}
import { useMutation, useQueryClient } from "@tanstack/react-query";

export function useLetterboxdImport() {
    const queryClient = useQueryClient();

    const { mutateAsync, isPending } = useMutation({
        mutationFn: async () => {
            const imported = await window.electron.importDataFromLetterboxd();
            return imported;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["movies"] });
            queryClient.invalidateQueries({ queryKey: ["activities"] });
            queryClient.invalidateQueries({ queryKey: ["movieDetails"] });
        }
    })

    return { mutateAsync, isPending }
}
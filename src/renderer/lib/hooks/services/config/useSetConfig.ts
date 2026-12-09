import { AppConfig } from "#types/common";
import { useMutation, useQueryClient } from "@tanstack/react-query";

export function useSetConfig() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({ config }: { config: AppConfig }) => {
            const result = await window.electron.setConfig(JSON.stringify(config));

            if (!result.success) throw new Error(result.message || "Failed to set config");

            return result;
        },
        onSuccess: async (_result) => {
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: ["config"] }),
                queryClient.invalidateQueries({ queryKey: ["animeList"] }),
                queryClient.invalidateQueries({ queryKey: ["movies"] }),
            ]);
        }
    });
}
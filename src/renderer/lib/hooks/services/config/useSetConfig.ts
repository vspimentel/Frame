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
        onMutate: ({ config }) => {
            const previous = queryClient.getQueryData<AppConfig>(["config"]);
            return { previous };
        },
        onSuccess: (_result, { config }, context) => {
            queryClient.setQueryData(["config"], config);

            const previous = context?.previous;
            if (previous?.moviesFolder !== config.moviesFolder) {
                void queryClient.invalidateQueries({ queryKey: ["movies"] });
            }
            if (previous?.animeFolder !== config.animeFolder) {
                void queryClient.invalidateQueries({ queryKey: ["animeList"] });
            }
            if (previous?.tvShowsFolder !== config.tvShowsFolder) {
                queryClient.setQueryData(["tvShowListForceUpdate"], true);
                void queryClient.invalidateQueries({ queryKey: ["tvShowList"] });
            }
        },
    });
}

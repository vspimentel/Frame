import { useQuery, useQueryClient } from "@tanstack/react-query";

export function useGetTvShowLEpisodes(tvShowId: number) {
    const queryClient = useQueryClient();

    const query = useQuery({
        queryKey: ["tvShowLEpisodes", tvShowId],
        queryFn: async () => {
            const episodes = await window.electron.getTvShowLEpisodes(tvShowId);
            await queryClient.invalidateQueries({ queryKey: ["tvShowDetails", tvShowId] });
            return episodes;
        },
        staleTime: 5 * 60 * 1000,
        gcTime: 30 * 60 * 1000,
        refetchOnMount: "always",
        refetchOnWindowFocus: false,
        enabled: !!tvShowId,
    });

    return query;
}


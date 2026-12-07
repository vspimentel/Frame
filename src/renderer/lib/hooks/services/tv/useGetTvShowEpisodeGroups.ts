import { useQuery } from "@tanstack/react-query";

export function useGetTvEpisodeGroups(tmdbId: number) {
    return useQuery({
        queryKey: ["tvShowEpisodeGroups", tmdbId],
        queryFn: () => window.electron.getTvShowEpisodeGroups(tmdbId),
        staleTime: 5 * 60 * 1000,
        gcTime: 30 * 60 * 1000,
        refetchOnWindowFocus: false,
        enabled: !!tmdbId,
    });
}

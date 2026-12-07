import { useQuery } from "@tanstack/react-query";

export function useGetTvSeasons(tmdbId: number) {
    return useQuery({
        queryKey: ["tvShowSeasons", tmdbId],
        queryFn: () => window.electron.getTvShowSeasons(tmdbId),
        staleTime: 5 * 60 * 1000,
        gcTime: 30 * 60 * 1000,
        refetchOnWindowFocus: false,
        enabled: !!tmdbId,
    });
}

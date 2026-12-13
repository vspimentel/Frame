import { useQuery } from "@tanstack/react-query";

export function useGetTvEpisodes(tmdbId?: number, seasonNumber?: number) {
    return useQuery({
        queryKey: ["tvShowEpisodes", tmdbId, seasonNumber],
        queryFn: () => {
            if ((tmdbId || 0) <= 0 || seasonNumber === undefined) return Promise.resolve([]);
            return window.electron.getTvShowEpisodes(tmdbId!, seasonNumber!);
        },
        staleTime: 5 * 60 * 1000,
        gcTime: 30 * 60 * 1000,
        refetchOnWindowFocus: false,
        enabled: !!tmdbId && seasonNumber !== undefined,
    });
}

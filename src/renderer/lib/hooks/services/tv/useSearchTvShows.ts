import { useQuery } from "@tanstack/react-query";

export function useSearchTvShows(query: string) {
    return useQuery({
        queryKey: ["tvShowsSearch", query],
        queryFn: () => window.electron.searchTvShows(query),
        staleTime: 5 * 60 * 1000,
        gcTime: 30 * 60 * 1000,
        refetchOnWindowFocus: false,
        enabled: query.trim().length > 0,
    });
}

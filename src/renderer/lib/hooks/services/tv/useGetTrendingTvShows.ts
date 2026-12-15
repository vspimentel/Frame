import { useQuery } from "@tanstack/react-query";

export function useGetTrendingTvShows() {
    return useQuery({
        queryKey: ["trendingTvShows"],
        queryFn: () => window.electron.getTrendingTvShows(),
        staleTime: 5 * 60 * 1000,
        gcTime: 30 * 60 * 1000,
        refetchOnWindowFocus: false,
    });
}

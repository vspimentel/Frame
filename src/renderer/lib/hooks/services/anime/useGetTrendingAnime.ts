import { useQuery } from "@tanstack/react-query";

export function useGetTrendingAnime() {
    return useQuery({
        queryKey: ["trendingAnime"],
        queryFn: () => window.electron.getTrendingAnime(),
        staleTime: 5 * 60 * 1000,
        gcTime: 30 * 60 * 1000,
        refetchOnWindowFocus: false,
    });
}

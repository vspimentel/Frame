import { useQuery } from "@tanstack/react-query";

export function useGetTrendingGames() {
    return useQuery({
        queryKey: ["trendingGames"],
        queryFn: () => window.electron.getTrendingGames(),
        staleTime: 5 * 60 * 1000,
        gcTime: 30 * 60 * 1000,
        refetchOnWindowFocus: false,
    });
}

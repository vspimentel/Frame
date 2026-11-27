import { useQuery } from "@tanstack/react-query";

export function useGetTrendingMovies(enabled = true) {
    return useQuery({
        queryKey: ["trendingMovies"],
        queryFn: () => window.electron.getTrendingMovies(),
        staleTime: 5 * 60 * 1000,
        gcTime: 30 * 60 * 1000,
        refetchOnWindowFocus: false,
    });
}

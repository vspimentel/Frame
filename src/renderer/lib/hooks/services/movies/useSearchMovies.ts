import { useQuery } from "@tanstack/react-query";

export function useSearchMovies(query: string) {
  return useQuery({
    queryKey: ["moviesSearch", query],
    queryFn: () => window.electron.searchMovies(query),
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
    refetchOnWindowFocus: false,
    enabled: query.trim().length > 0,
  });
}

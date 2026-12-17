import { useQuery } from "@tanstack/react-query";

export function useGetMovieImages(tmdbId: number, type: string) {
  return useQuery({
    queryKey: ["movieImages", tmdbId, type],
    queryFn: () => window.electron.getMovieImages(tmdbId, type),
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
    refetchOnWindowFocus: false,
    enabled: !!tmdbId,
  });
}

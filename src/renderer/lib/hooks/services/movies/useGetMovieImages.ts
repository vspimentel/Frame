import { useQuery } from "@tanstack/react-query";

export function useGetMovieImages(tmbdId: number, type: string) {
  return useQuery({
    queryKey: ["movieImages", tmbdId, type],
    queryFn: () => window.electron.getMovieImages(tmbdId, type),
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
    refetchOnWindowFocus: false,
    enabled: !!tmbdId,
  });
}

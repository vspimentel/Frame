import { useQuery } from "@tanstack/react-query";

export function useGetTvShowImages(tmdbId: number, type: string) {
    return useQuery({
        queryKey: ["tvShowImages", tmdbId, type],
        queryFn: () => window.electron.getTvShowImages(tmdbId, type),
        staleTime: 5 * 60 * 1000,
        gcTime: 30 * 60 * 1000,
        refetchOnWindowFocus: false,
        enabled: !!tmdbId,
    });
}

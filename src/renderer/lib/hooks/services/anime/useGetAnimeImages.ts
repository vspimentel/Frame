import { useQuery } from "@tanstack/react-query";



export function useGetAnimeImages(tmdbId: number | null, format: string | null, type: string,) {
    return useQuery({
        queryKey: ["animeImages", tmdbId, format, type],
        queryFn: () => (tmdbId && format) ? window.electron.getAnimeImages(tmdbId, format, type) : [],
        staleTime: 5 * 60 * 1000,
        gcTime: 30 * 60 * 1000,
        refetchOnWindowFocus: false,
        enabled: !!tmdbId,
    });
}

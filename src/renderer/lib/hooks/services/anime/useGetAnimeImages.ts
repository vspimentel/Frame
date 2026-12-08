import { useQuery } from "@tanstack/react-query";



export function useGetAnimeImages(tmbdId: number | null, format: string | null, type: string,) {
    return useQuery({
        queryKey: ["animeImages", tmbdId, format, type],
        queryFn: () => (tmbdId && format) ? window.electron.getAnimeImages(tmbdId, format, type) : [],
        staleTime: 5 * 60 * 1000,
        gcTime: 30 * 60 * 1000,
        refetchOnWindowFocus: false,
        enabled: !!tmbdId,
    });
}

import { useQuery } from "@tanstack/react-query";

export function useGetTvShowImages(tmbdId: number, type: string) {
    return useQuery({
        queryKey: ["tvShowImages", tmbdId, type],
        queryFn: () => window.electron.getTvShowImages(tmbdId, type),
        staleTime: 5 * 60 * 1000,
        gcTime: 30 * 60 * 1000,
        refetchOnWindowFocus: false,
        enabled: !!tmbdId,
    });
}

import { useQuery } from "@tanstack/react-query";

export function useGetTvShowLocalFiles(tvShowId: number, enabled = true) {
    return useQuery({
        queryKey: ["tvShowLocalFiles", tvShowId],
        queryFn: () => window.electron.getTvShowLocalFiles(tvShowId),
        staleTime: 5 * 60 * 1000,
        gcTime: 30 * 60 * 1000,
        refetchOnWindowFocus: false,
        enabled: !!tvShowId && enabled,
    });
}
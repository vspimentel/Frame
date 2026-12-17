import { useQuery } from "@tanstack/react-query";

export function useGetLocalEpisodeFiles(animeId: number, excludeAssigned = false, enabled = true) {
    return useQuery({
        queryKey: ["localEpisodeFiles", animeId, excludeAssigned],
        queryFn: () => window.electron.getLocalEpisodeFiles(animeId, excludeAssigned),
        staleTime: 5 * 60 * 1000,
        gcTime: 30 * 60 * 1000,
        refetchOnWindowFocus: false,
        enabled: !!animeId && enabled,
    });
}

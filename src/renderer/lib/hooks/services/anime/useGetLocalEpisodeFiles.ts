import { useQuery } from "@tanstack/react-query";

export function useGetLocalEpisodeFiles(animeId: number, excludeAssignedEpisodes = false, enabled = true) {
    return useQuery({
        queryKey: ["localEpisodeFiles", animeId, excludeAssignedEpisodes],
        queryFn: () => window.electron.getLocalEpisodeFiles(animeId, excludeAssignedEpisodes),
        staleTime: 5 * 60 * 1000,
        gcTime: 30 * 60 * 1000,
        refetchOnWindowFocus: false,
        enabled: !!animeId && enabled,
    });
}

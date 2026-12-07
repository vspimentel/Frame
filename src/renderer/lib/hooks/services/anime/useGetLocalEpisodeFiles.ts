import { useQuery } from "@tanstack/react-query";

export function useGetLocalEpisodeFiles(animeId: number) {
    return useQuery({
        queryKey: ["localEpisodeFiles", animeId],
        queryFn: () => window.electron.getLocalEpisodeFiles(animeId),
        staleTime: 5 * 60 * 1000,
        gcTime: 30 * 60 * 1000,
        refetchOnWindowFocus: false,
        enabled: !!animeId,
    });
}

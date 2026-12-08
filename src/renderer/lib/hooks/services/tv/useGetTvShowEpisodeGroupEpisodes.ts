import { useQuery } from "@tanstack/react-query";

export function useGetTvEpisodeGroup(groupId?: number) {
    return useQuery({
        queryKey: ["tvShowEpisodeGroup", groupId],
        queryFn: () => window.electron.getTvShowEpisodeGroup(groupId!),
        staleTime: 5 * 60 * 1000,
        gcTime: 30 * 60 * 1000,
        refetchOnWindowFocus: false,
        enabled: !!groupId,
    });
}

import { useQuery } from "@tanstack/react-query";

export function useGetGameImages(type: string, steamId?: number, steamGridId?: number) {
    return useQuery({
        queryKey: ["gameImages", steamId, steamGridId, type],
        queryFn: () => window.electron.getGameImages(type, steamId, steamGridId),
        staleTime: 5 * 60 * 1000,
        gcTime: 30 * 60 * 1000,
        refetchOnWindowFocus: false,
        enabled: !!steamId || !!steamGridId,
    });
}

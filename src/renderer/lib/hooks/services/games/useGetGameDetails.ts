import { useQuery } from "@tanstack/react-query";

export function useGetGameDetails(gameId: number) {
    return useQuery({
        queryKey: ["gameDetails", gameId],
        queryFn: () => window.electron.getGameDetails(gameId),
        staleTime: 5 * 60 * 1000,
        gcTime: 30 * 60 * 1000,
        refetchOnMount: "always",
        refetchOnWindowFocus: false,
        enabled: !!gameId,
    });
}
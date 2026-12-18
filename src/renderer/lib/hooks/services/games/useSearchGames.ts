import { useQuery } from "@tanstack/react-query";

export function useSearchGames(query: string) {
    return useQuery({
        queryKey: ["gamesSearch", query],
        queryFn: () => window.electron.searchGames(query),
        staleTime: 5 * 60 * 1000,
        gcTime: 30 * 60 * 1000,
        refetchOnWindowFocus: false,
        enabled: query.trim().length > 0,
    });
}

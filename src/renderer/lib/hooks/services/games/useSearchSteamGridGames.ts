import { useQuery } from "@tanstack/react-query";

export function useSearchSteamGridGames(query: string) {
    return useQuery({
        queryKey: ["steamGridGamesSearch", query],
        queryFn: () => window.electron.searchSteamGridGames(query),
        staleTime: 5 * 60 * 1000,
        gcTime: 30 * 60 * 1000,
        refetchOnWindowFocus: false,
        enabled: query.trim().length > 0,
    });
}

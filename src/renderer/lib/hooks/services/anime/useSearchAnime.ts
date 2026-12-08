import { useQuery } from "@tanstack/react-query";

export function useSearchAnime(query: string) {
    return useQuery({
        queryKey: ["animeSearch", query],
        queryFn: () => window.electron.searchAnime(query),
        staleTime: 5 * 60 * 1000,
        gcTime: 30 * 60 * 1000,
        refetchOnWindowFocus: false,
        enabled: query.trim().length > 0,
    });
}

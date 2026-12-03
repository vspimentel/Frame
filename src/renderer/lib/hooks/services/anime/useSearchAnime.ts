import { useQuery } from "@tanstack/react-query";

/**
 * Fetches movies based on a search title using React Query.
 * @param {string} query - The query to search for movies.
 */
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

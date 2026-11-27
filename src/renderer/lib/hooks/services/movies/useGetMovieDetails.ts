import { useQuery } from "@tanstack/react-query";

/**
 * Fetches movie data for a given movie ID using React Query.
 * @param {number} id - The ID of the movie for which to fetch data.
 */
export function useGetMovieDetails(id: number) {
    return useQuery({
        queryKey: ["movieDetails", id],
        queryFn: () => window.electron.getMovieDetails(id),
        staleTime: 5 * 60 * 1000,
        gcTime: 30 * 60 * 1000,
        refetchOnMount: "always",
        refetchOnWindowFocus: false,
        enabled: !!id,
    });
}
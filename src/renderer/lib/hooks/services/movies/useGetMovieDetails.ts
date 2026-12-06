import { useQuery } from "@tanstack/react-query";

export function useGetMovieDetails(movieId: number) {
    return useQuery({
        queryKey: ["movieDetails", movieId],
        queryFn: () => window.electron.getMovieDetails(movieId),
        staleTime: 5 * 60 * 1000,
        gcTime: 30 * 60 * 1000,
        refetchOnMount: "always",
        refetchOnWindowFocus: false,
        enabled: !!movieId,
    });
}
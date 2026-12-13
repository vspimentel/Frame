import { useQuery } from "@tanstack/react-query";

export function useGetMovieExtraFiles(movieId: number, enabled = true) {
    return useQuery({
        queryKey: ["movieExtraFiles", movieId],
        queryFn: () => window.electron.getMovieExtraFiles(movieId),
        staleTime: 5 * 60 * 1000,
        gcTime: 30 * 60 * 1000,
        refetchOnWindowFocus: false,
        enabled: !!movieId && enabled,
    });
}

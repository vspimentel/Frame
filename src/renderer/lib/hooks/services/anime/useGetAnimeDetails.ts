import { useQuery } from "@tanstack/react-query";

export function useGetAnimeDetails(animeId: number) {
    return useQuery({
        queryKey: ["animeDetails", animeId],
        queryFn: () => window.electron.getAnimeDetails(animeId),
        staleTime: 5 * 60 * 1000,
        gcTime: 30 * 60 * 1000,
        refetchOnMount: "always",
        refetchOnWindowFocus: false,
        enabled: !!animeId,
    });
}
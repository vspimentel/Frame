import { useQuery } from "@tanstack/react-query";

export function useGetAnimeDetails(id: number) {
    return useQuery({
        queryKey: ["animeDetails", id],
        queryFn: () => window.electron.getAnimeDetails(id),
        staleTime: 5 * 60 * 1000,
        gcTime: 30 * 60 * 1000,
        refetchOnMount: "always",
        refetchOnWindowFocus: false,
        enabled: !!id,
    });
}
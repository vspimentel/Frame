import { useQuery } from "@tanstack/react-query";

export function useGetTvShowDetails(tvShowId: number) {
    return useQuery({
        queryKey: ["tvShowDetails", tvShowId],
        queryFn: () => window.electron.getTvShowDetails(tvShowId),
        staleTime: 5 * 60 * 1000,
        gcTime: 30 * 60 * 1000,
        refetchOnMount: "always",
        refetchOnWindowFocus: false,
        enabled: !!tvShowId,
    });
}
import { useQuery } from "@tanstack/react-query";

export function useGetTvShowDetails(tvShowId: number) {
    return useQuery({
        queryKey: ["tvShowDetails", tvShowId],
        queryFn: () => window.electron.getTvShowDetails(tvShowId),
        enabled: tvShowId > 0,
    });
}

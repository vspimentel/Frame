import { useQuery } from "@tanstack/react-query";

export function useGetMediaCounts() {
    return useQuery({
        queryKey: ["counts"],
        queryFn: () => window.electron.getMediaCounts(),
        staleTime: 5 * 60 * 1000,
        gcTime: 30 * 60 * 1000,
        refetchOnWindowFocus: false,
    });
}
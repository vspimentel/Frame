import { useQuery } from "@tanstack/react-query";

export function useSearchSubtitles(movieId: number, type: string, language: string) {
    return useQuery({
        queryKey: ["subtitles", movieId, type, language],
        queryFn: () => window.electron.searchSubtitles(movieId, type, language),
        staleTime: 5 * 60 * 1000,
        gcTime: 30 * 60 * 1000,
        refetchOnWindowFocus: false,
    });
}

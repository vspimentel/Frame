import { keepPreviousData, useQuery } from "@tanstack/react-query";

export function useGetFramePreview(mediaId: number, type: string, seconds: number, episodeId?: number) {
    return useQuery({
        queryKey: ["episodeFrame", mediaId, episodeId, seconds],
        queryFn: async () => {
            const result = await window.electron.getFramePreview(mediaId, type, seconds, episodeId);
            return result;
        },
        placeholderData: keepPreviousData,
        staleTime: Infinity,
        refetchOnWindowFocus: false,
        retry: false,
    });
}

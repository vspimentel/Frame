import { useQuery, useQueryClient } from "@tanstack/react-query";

export function useGetAnimeEpisodes(animeId: number) {
    const queryClient = useQueryClient();

    const query = useQuery({
        queryKey: ["animeEpisodes", animeId],
        queryFn: async () => {
            const episodes = await window.electron.getAnimeEpisodes(animeId);
            await queryClient.invalidateQueries({ queryKey: ["animeDetails", animeId] });
            return episodes;
        },
        staleTime: 5 * 60 * 1000,
        gcTime: 30 * 60 * 1000,
        refetchOnMount: "always",
        refetchOnWindowFocus: false,
        enabled: !!animeId,
    });

    return query;
}


import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef } from "react";

export function useGetAnimeList() {
    const updateRef = useRef(false);
    const queryClient = useQueryClient();

    const query = useQuery({
        queryKey: ["animeList"],
        queryFn: async () => {
            const anime = await window.electron.getAnimeList(updateRef.current);
            queryClient.invalidateQueries({ queryKey: ["counts"] });
            return anime;
        },
        staleTime: 5 * 60 * 1000,
        gcTime: 30 * 60 * 1000,
        refetchOnWindowFocus: false,
    });

    const update = async () => {
        updateRef.current = true;
        return query.refetch().finally(() => {
            updateRef.current = false;
        });
    };

    return { ...query, update };
}

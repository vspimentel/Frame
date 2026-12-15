import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef } from "react";

export function useGetTvShows() {
    const updateRef = useRef(false);
    const queryClient = useQueryClient();

    const query = useQuery({
        queryKey: ["tvShows"],
        queryFn: async () => {
            const movies = await window.electron.getTvShows(updateRef.current);
            queryClient.invalidateQueries({ queryKey: ["counts"] });
            return movies;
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

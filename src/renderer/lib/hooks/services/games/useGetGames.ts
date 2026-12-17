import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef } from "react";

export function useGetGames() {
    const updateRef = useRef(false);
    const queryClient = useQueryClient();

    const query = useQuery({
        queryKey: ["games"],
        queryFn: async () => {
            const games = await window.electron.getGames(updateRef.current);
            queryClient.invalidateQueries({ queryKey: ["counts"] });
            return games;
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

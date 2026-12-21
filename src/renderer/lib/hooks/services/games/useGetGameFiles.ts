import { useQuery } from "@tanstack/react-query";

export function useGetGameFiles(gameId: number, relativePath?: string) {
    return useQuery({
        queryKey: ["gameFiles", gameId, relativePath ?? ""],
        queryFn: () => window.electron.getGameFiles(gameId, relativePath),
        staleTime: 5 * 60 * 1000,
        gcTime: 30 * 60 * 1000,
        refetchOnMount: "always",
        refetchOnWindowFocus: false,
        enabled: !!gameId,
    });
}

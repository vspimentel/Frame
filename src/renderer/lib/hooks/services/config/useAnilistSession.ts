import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

export function useAnilistSession() {
    const KEY = ["anilist-session"];
    const queryClient = useQueryClient();

    const session = useQuery({
        queryKey: KEY,
        queryFn: () => window.electron.isLoggedInToAnilist(),
        staleTime: Infinity,
    });

    const login = useMutation({
        mutationFn: () => window.electron.loginToAnilist(),
        onSuccess: (username) => queryClient.setQueryData(KEY, username),
    });

    const logout = useMutation({
        mutationFn: () => window.electron.logoutFromAnilist(),
        onSuccess: () => queryClient.setQueryData(KEY, null),
    });

    return { username: session.data, isLoading: session.isLoading, login, logout };
}
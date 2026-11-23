import { useInfiniteQuery } from "@tanstack/react-query";

export function useGetActivities(pageSize: number = 8) {
    return useInfiniteQuery({
        queryKey: ["activities"],
        initialPageParam: 1,
        queryFn: ({ pageParam }) =>
            window.electron.getActivities(pageParam, pageSize),
        getNextPageParam: (lastPage, _allPages, lastPageParam) =>
            lastPage.length === pageSize ? lastPageParam + 1 : undefined,
    });
}

import { ActivityFilters } from "#types/history";
import { useInfiniteQuery } from "@tanstack/react-query";

export function useGetActivities(pageSize: number = 8, filters: ActivityFilters) {
    return useInfiniteQuery({
        queryKey: ["activities", filters],
        initialPageParam: 1,
        queryFn: ({ pageParam }) => {
            const filtersString = JSON.stringify(filters);
            return window.electron.getActivities(pageParam, pageSize, filtersString);
        },
        getNextPageParam: (lastPage, _allPages, lastPageParam) =>
            lastPage.length === pageSize ? lastPageParam + 1 : undefined,
    });
}

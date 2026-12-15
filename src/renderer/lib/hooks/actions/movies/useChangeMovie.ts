import { useMutation, useQueryClient } from "@tanstack/react-query";

export function useChangeMovie() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: async ({ movieId, tmdbId }: { movieId: number; tmdbId: number }) => {
      const result = await window.electron.changeMovie(movieId, tmdbId);

      if (!result.success) throw new Error(result.message || "Failed to change movie");

      return result;
    },
    onSuccess: async (_result, { movieId }) => {
      await Promise.all([
        client.invalidateQueries({ queryKey: ["movies"] }),
        client.invalidateQueries({ queryKey: ["movieDetails", movieId] }),
      ]);
    }
  });
}
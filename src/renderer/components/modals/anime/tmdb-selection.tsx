import PosterFallback from "#components/fallbacks/poster-fallback";
import { Dialog, DialogContent, DialogHeader } from "#components/ui/dialog"
import { Button } from "#components/ui/button"
import { InputGroup, InputGroupAddon, InputGroupInput } from "#components/ui/input-group"
import { CalendarDays, Search, Sparkles } from "lucide-react"
import { useState } from "react";
import useDebounce from "#hooks/common/useDebounce";
import { Anime } from "#types/anime";
import { showToast } from "#utils/common";
import { useSearchMovies } from "#hooks/services/movies/useSearchMovies";
import { useSearchTvShows } from "#hooks/services/tv/useSearchTvShows";
import { useChangeAnimeTMDBId } from "#hooks/actions/anime/useChangeAnimeTMDBId";

const TMDBSelectionModal = ({ open, onOpenChange, anime, onClose, onAnimeSelected }: { open: boolean; onOpenChange: (open: boolean) => void; anime: Anime; onClose: () => void; onAnimeSelected?: (tmdbId: number, title: string) => void }) => {
    const [query, setQuery] = useState(anime.folder);

    const debouncedQuery = useDebounce(query, 500);

    const { data: results, isLoading, error } = anime.format === "movie"
        ? useSearchMovies(debouncedQuery)
        : useSearchTvShows(debouncedQuery);


    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setQuery(e.target.value);
    };

    const getReleaseYear = (releaseDate?: string) => {
        if (!releaseDate || releaseDate === "NaN") {
            return "Unknown";
        }

        const date = new Date(releaseDate);

        return Number.isNaN(date.getTime())
            ? "Unknown"
            : date.getFullYear().toString();
    };

    const changeAnimeTMDBId = useChangeAnimeTMDBId();
    const [selectedId, setSelectedId] = useState<number | null>(null);

    const handleSelectAnimeTMDBId = async (tmdbId: number, title: string) => {
        setSelectedId(tmdbId);
        try {
            const result = await changeAnimeTMDBId.mutateAsync({ animeId: anime.id, tmdbId: tmdbId, title: title });

            onAnimeSelected?.(tmdbId, title);

            showToast({
                title: "Action successful",
                message: result.message,
                type: "success",
            });

            onClose();
        } catch (error) {
            showToast({
                title: "Action failed",
                message: error instanceof Error ? error.message : "An unexpected error occurred",
                type: "error",
            });
        }
    };


    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="w-[min(92vw,640px)] gap-0 overflow-hidden rounded-2xl border border-white/10 bg-zinc-950/95 p-0 text-white shadow-2xl backdrop-blur-xl">
                <DialogHeader className="border-b border-white/10 px-6 pb-5 pt-6">
                    <div className="mb-4 flex items-center gap-2 text-xs font-medium uppercase tracking-[0.18em] text-white/45">
                        <Sparkles size={15} /> Anime match
                    </div>
                    <h2 className="text-xl font-light tracking-tight">Choose the right anime</h2>
                    <p className="mt-1.5 text-sm text-white/50">Select a match for <span className="text-white/80">{anime.title}</span></p>
                    <InputGroup className="mt-5 rounded-xl border border-white/10 bg-white/4 px-2 h-11 text-sm text-white/40">
                        <InputGroupInput
                            placeholder="Search other anime titles..."
                            onChange={handleChange}
                            value={query || ""}
                        />
                        <InputGroupAddon>
                            <Search size={16} />
                        </InputGroupAddon>
                        <InputGroupAddon align={"inline-end"}>
                            <span className="ml-auto rounded-md border border-white/10 px-1.5 py-0.5 text-[10px] tracking-wide text-white/30">TMDB</span>
                        </InputGroupAddon>
                    </InputGroup>
                </DialogHeader>

                <div className="soft-scrollbar max-h-[min(58vh,440px)] space-y-2 overflow-y-auto p-4">
                    {isLoading ? Array.from({ length: 4 }, (_, index) => (
                        <div key={`movie-result-skeleton-${index}`} className="flex animate-pulse items-center gap-4 rounded-xl border border-white/[0.07] bg-white/2.5 p-3" aria-hidden="true">
                            <div className="aspect-2/3 w-15 shrink-0 rounded-lg bg-white/[0.07]" />
                            <div className="min-w-0 flex-1 space-y-2.5">
                                <div className="h-3.5 w-3/4 rounded bg-white/10" />
                                <div className="h-2.5 w-1/2 rounded bg-white/[0.07]" />
                                <div className="h-2.5 w-full rounded bg-white/6" />
                                <div className="h-2.5 w-4/5 rounded bg-white/6" />
                            </div>
                            <div className="h-8 w-16 shrink-0 rounded-lg bg-white/[0.07]" />
                        </div>
                    )) : results && results.map((result) => {
                        const year = "release_date" in result ? getReleaseYear(result.release_date) : getReleaseYear(result.first_air_date);
                        const title = "title" in result ? result.title : result.name;
                        return (
                            <div
                                key={result.id}
                                className="flex w-full items-center gap-4 rounded-xl border border-white/[0.07] bg-white/2.5 p-3"
                            >
                                <div className="*:aspect-2/3 w-15 shrink-0 overflow-hidden rounded-lg bg-white/5">
                                    {result.poster_path ? (
                                        <img
                                            src={`https://image.tmdb.org/t/p/w500${result.poster_path}`}
                                            alt={`${title} poster`}
                                            className="h-full w-full rounded-lg object-cover border-white/10 bg-gradient-to-"
                                        />

                                    ) : (
                                        <PosterFallback type="anime" />
                                    )}
                                </div>
                                <div className="min-w-0 flex-1">
                                    <div className="truncate text-sm font-medium text-white/85 transition group-hover:text-white">{title}</div>
                                    <div className="mt-1.5 flex items-center gap-1.5 text-xs text-white/40">
                                        <CalendarDays size={13} />
                                        {year}
                                    </div>
                                    <div className="mt-2 line-clamp-2 overflow-hidden text-xs text-white/35">
                                        {result.overview || "No description available."}
                                    </div>
                                </div>
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => handleSelectAnimeTMDBId(Number(result.id), title)}
                                    disabled={changeAnimeTMDBId.isPending}
                                    className="rounded-lg border border-white/10 px-3 py-1.5 text-xs text-white/50 hover:border-white/20 hover:bg-white/10 hover:text-white"
                                >
                                    {changeAnimeTMDBId.isPending && Number(anime.id) === selectedId ? "Changing..." : "Select"}
                                </Button>
                            </div>
                        )
                    })}
                    {debouncedQuery.trim() && !isLoading && !results?.length &&
                        <div className="py-8 text-center text-xs text-white/35">
                            No results found for <span className="font-medium text-white/55">"{debouncedQuery}"</span>
                        </div>
                    }
                </div>
                <div className="border-t border-white/10 px-6 py-3 text-center text-[11px] text-white/30">
                    Choose a result to update this anime's match
                </div>
            </DialogContent>
        </Dialog>
    )
}

export default TMDBSelectionModal

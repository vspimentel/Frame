import { TvShow, TvShowListPreferences } from "#types/tv";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "#components/ui/select";
import { AlignJustify, SlidersHorizontal, Grid2X2, LayoutGrid, List, Search, RotateCcw, Plus, RefreshCw, ArrowDownWideNarrow, ArrowUpWideNarrow, ArrowUp } from "lucide-react";
import { safeParse, showToast } from "#utils/common";
import { useAppContext } from "#hooks/common/usePageContext";
import { useEffect, useMemo, useRef, useState } from "react";
import { useGetTvShows } from "#hooks/services/tv/useGetTvShows";
import { Genre } from "#types/movies";
import { normalizeTitle } from "#utils/details";
import { useScrollToTop } from "#hooks/common/useScrollToTop";
import ListSidebar from "#components/layout/list-sidebar";
import { InputGroup, InputGroupAddon, InputGroupInput, InputGroupText } from "#components/ui/input-group";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "#components/ui/popover";
import { Button } from "#components/ui/button";
import DoubleSliderInput from "#components/ui/double-slider-input";
import { Field, FieldLabel } from "#components/ui/field";
import TvShowCard from "#components/tv/tv-card";
import TvShowSelectionModal from "#components/modals/tv/tv-show-selection";
import ManualTvShowAdditionModal from "#components/modals/tv/manual-addition";
import TvShowPosterSelectionModal from "#components/modals/tv/poster-selection";

const TV_SHOW_LIST_PREFERENCES_KEY = "tv-show-library-preferences";
const TV_SHOW_LIST_SCROLL_KEY = "tv-show-library-scroll";

const MIN_YEAR = 1950;
const MAX_YEAR = 2030;

const DEFAULT_PREFERENCES: TvShowListPreferences = {
    layout: "poster",
    sortBy: "title",
    sortDirection: "asc",
    query: "",
    yearRange: [MIN_YEAR, MAX_YEAR],
    genre: "",
};


const layoutItems: SelectItem[] = [
    { value: "poster", label: { text: "Poster grid", icon: <LayoutGrid size={13} className="text-cyan-100/55" /> } },
    { value: "compact", label: { text: "Compact grid", icon: <Grid2X2 size={13} className="text-cyan-100/55" /> } },
    { value: "list", label: { text: "List", icon: <List size={13} className="text-cyan-100/55" /> } },
    { value: "details", label: { text: "Details", icon: <AlignJustify size={13} className="text-cyan-100/55" /> } }
];

const sortItems: SelectItem[] = [
    { value: "title", label: "Title" },
    { value: "releaseDate", label: "Release date" },
    { value: "rating", label: "Rating" },
    { value: "seasons", label: "Seasons" }
];

function readTvShowListPreferences(): TvShowListPreferences {
    try {
        const saved = safeParse<TvShowListPreferences>(localStorage.getItem(TV_SHOW_LIST_PREFERENCES_KEY), DEFAULT_PREFERENCES);
        const [from, to] = Array.isArray(saved.yearRange) ? saved.yearRange : [MIN_YEAR, MAX_YEAR];
        return {
            layout: saved.layout,
            sortBy: saved.sortBy,
            sortDirection: saved.sortDirection,
            query: saved.query ?? "",
            yearRange: [
                Math.max(MIN_YEAR, Number(from) || MIN_YEAR),
                Math.min(MAX_YEAR, Number(to) || MAX_YEAR)
            ],
            genre: saved.genre ?? ""
        };
    } catch {
        return DEFAULT_PREFERENCES;
    }
}

const TvShowListPage = () => {
    const { counts } = useAppContext();

    const { data: tvShows, update, isLoading, isRefetching, error } = useGetTvShows();

    const { genreItems } = useMemo(() => {
        const genresSet = new Set<string>();

        (tvShows ?? []).forEach((tvShow) => {
            const genres = JSON.parse(tvShow.genres ?? "[]") as Genre[];
            genres.forEach((genre) => genresSet.add(genre.name));
        });

        const genreItems: SelectItem[] = [...genresSet]
            .map((genre) => ({ value: genre, label: genre }))
            .sort((a, b) => (a.label || "").localeCompare(b.label || ""));

        return { genreItems };
    }, [tvShows]);

    const [preferences, setPreferences] = useState<TvShowListPreferences>(readTvShowListPreferences);

    useEffect(() => {
        localStorage.setItem(TV_SHOW_LIST_PREFERENCES_KEY, JSON.stringify(preferences));
    }, [preferences]);

    const activeFilterCount = useMemo(() => {
        let count = 0;
        if (preferences.yearRange[0] !== MIN_YEAR || preferences.yearRange[1] !== MAX_YEAR) count++;
        if (preferences.genre) count++;
        return count;
    }, [preferences]);

    const filteredOrderedTvShows = useMemo(() => {
        if (!tvShows) return [];
        let filtered = tvShows;

        if (preferences.query) {
            const query = preferences.query.toLowerCase();
            filtered = filtered.filter((tvShow) => {
                const title = tvShow.title?.toLowerCase() ?? "";
                const originalTitle = tvShow.originalTitle?.toLowerCase() ?? "";
                return title.includes(query) || originalTitle.includes(query);
            });
        }

        if (preferences.yearRange[0] !== MIN_YEAR || preferences.yearRange[1] !== MAX_YEAR) {
            const [startYear, endYear] = preferences.yearRange;
            filtered = filtered.filter((tvShow) => {
                const releaseYear = tvShow.releaseDate ? new Date(tvShow.releaseDate).getFullYear() : null;
                return releaseYear !== null && !Number.isNaN(releaseYear) && releaseYear >= startYear && releaseYear <= endYear;
            });
        }

        if (preferences.genre) {
            filtered = filtered.filter((tvShow) => {
                const genres = JSON.parse(tvShow.genres ?? "[]") as Genre[];
                return genres.some((g) => g.name === preferences.genre);
            });
        }

        return [...filtered].sort((a, b) => {
            const aValue = preferences.sortBy === "title" ? (a.title || a.folder) : a[preferences.sortBy as keyof TvShow];
            const bValue = preferences.sortBy === "title" ? (b.title || b.folder) : b[preferences.sortBy as keyof TvShow];

            const aEmpty = aValue === null || aValue === undefined;
            const bEmpty = bValue === null || bValue === undefined;

            if (aEmpty && bEmpty) return 0;
            if (aEmpty) return 1;
            if (bEmpty) return -1;

            if (typeof aValue === "string" && typeof bValue === "string") {
                return preferences.sortDirection === "asc"
                    ? normalizeTitle(aValue).localeCompare(normalizeTitle(bValue))
                    : normalizeTitle(bValue).localeCompare(normalizeTitle(aValue));
            } else if (typeof aValue === "number" && typeof bValue === "number") {
                return preferences.sortDirection === "asc" ? aValue - bValue : bValue - aValue;
            }

            return 0;
        });
    }, [tvShows, preferences]);

    const clearFilters = () => {
        setPreferences({
            ...preferences,
            yearRange: [MIN_YEAR, MAX_YEAR],
            genre: "",
        });
    };

    const [showAddTvShowModal, setShowAddTvShowModal] = useState(false);

    const handleUpdateList = async () => {
        const result = await update();
        if (result.isError) {
            showToast({
                title: "Could not update the library",
                message: "Something went wrong while updating your TV show library.",
                type: "error"
            });
        } else {
            showToast({
                title: "Tv show library updated",
                message: "Your TV show library has been successfully updated.",
                type: "success"
            });
        }
    };

    const scrollRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (isLoading || !scrollRef.current) return;
        scrollRef.current.scrollTop = Number(sessionStorage.getItem(TV_SHOW_LIST_SCROLL_KEY) ?? 0);
    }, [isLoading]);

    const { handleScrollToTop } = useScrollToTop(scrollRef, TV_SHOW_LIST_SCROLL_KEY);

    const [tvShowForChange, setTvShowForChange] = useState<TvShow | null>(null);
    const [tvShowForPosterChange, setTvShowForPosterChange] = useState<TvShow | null>(null);

    return (
        <>
            <div className="mx-auto flex h-full w-full max-w-[1800px] gap-6 p-5 text-white md:p-7">
                <ListSidebar />
                <main className="flex min-w-0 flex-1 flex-col overflow-hidden rounded-2xl border border-white/8 bg-black/15 shadow-2xl backdrop-blur-md">
                    <header className="flex flex-wrap items-end justify-between gap-4 border-b border-white/8 px-5 py-5 md:px-7 md:py-6">
                        <div>
                            <div className="mb-1 text-[10px] font-medium uppercase tracking-[0.22em] text-cyan-100/55">Your collection</div>
                            <h1 className="text-2xl font-light tracking-tight md:text-3xl">All TV shows</h1>
                            <p className="mt-1.5 text-xs text-white/40">Detailed information about your TV show library</p>
                        </div>
                        <div className="flex items-center gap-2">
                            <InputGroup className="flex h-10 w-36 rounded-xl border-white/10 bg-white/4 shadow-none focus-within:border-white/20 focus-within:ring-0 sm:w-64">
                                <InputGroupAddon align="inline-start" className="pl-3 text-white/40">
                                    <InputGroupText>
                                        <Search size={15} />
                                    </InputGroupText>
                                </InputGroupAddon>
                                <InputGroupInput
                                    placeholder="Search in your library..."
                                    value={preferences.query}
                                    onChange={(event) => setPreferences({ ...preferences, query: event.target.value })}
                                    className="h-full min-w-0 px-0 text-sm text-white placeholder:text-white/35"
                                />
                            </InputGroup>
                            <Popover>
                                <PopoverTrigger
                                    render={
                                        <Button
                                            type="button" variant="ghost" size="icon"
                                            className="cursor-pointer relative h-10 w-10 rounded-xl border border-white/10 bg-white/4 text-white/50 hover:bg-white/10 hover:text-white"
                                        />
                                    }
                                >
                                    <SlidersHorizontal size={16} />
                                    {activeFilterCount > 0 &&
                                        <span className="absolute -right-1 -top-1 flex size-4 items-center justify-center rounded-full bg-cyan-100 text-[9px] font-semibold text-zinc-900">
                                            {activeFilterCount}
                                        </span>
                                    }
                                </PopoverTrigger>
                                <PopoverContent align="end" className="w-[min(92vw,360px)] gap-3 rounded-xl border border-white/10 bg-zinc-950 p-4 text-white shadow-2xl">
                                    <div className="flex items-center justify-between">
                                        <PopoverTitle className="text-sm text-white/90">
                                            Filter TV shows
                                        </PopoverTitle>
                                        <Button
                                            type="button" variant="ghost" size="xs"
                                            onClick={clearFilters} className="rounded-lg border border-white/10 px-3 py-1.5 text-xs text-white/50 hover:border-white/20 hover:bg-white/10 hover:text-white"
                                        >
                                            <RotateCcw size={12} /> Clear
                                        </Button>
                                    </div>
                                    <DoubleSliderInput
                                        label="Year range"
                                        value={preferences.yearRange}
                                        min={MIN_YEAR}
                                        max={MAX_YEAR}
                                        onCommit={(value) => setPreferences({ ...preferences, yearRange: value })}
                                    />

                                    <Field>
                                        <FieldLabel>
                                            Genre
                                        </FieldLabel>
                                        <Select
                                            value={preferences.genre}
                                            items={genreItems}
                                            onValueChange={(value) => setPreferences({ ...preferences, genre: (value || "") })}
                                        >
                                            <SelectTrigger className="h-9 w-full border-white/10 bg-white/4 text-sm text-white/80">
                                                <SelectValue placeholder="Select a genre..." />
                                            </SelectTrigger>
                                            <SelectContent>
                                                {genreItems.map((item) =>
                                                    <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>
                                                )}
                                            </SelectContent>
                                        </Select>
                                    </Field>
                                </PopoverContent>
                            </Popover>
                            <Button
                                type="button" variant="ghost" size="icon"
                                title="Add TV show"
                                onClick={() => setShowAddTvShowModal(true)}
                                className="cursor-pointer h-10 w-10 rounded-xl border border-white/10 bg-white/4 text-white/50 hover:bg-white/10 hover:text-white"
                            >
                                <Plus size={16} />
                            </Button>
                            <Button
                                type="button" variant="ghost" size="icon"
                                title="Update library"
                                className="cursor-pointer h-10 w-10 rounded-xl border border-white/10 bg-white/4 text-white/50 hover:bg-white/10 hover:text-white"
                                onClick={handleUpdateList}
                                disabled={isRefetching}
                            >
                                <RefreshCw size={15} className={isRefetching ? "animate-spin" : ""} />
                            </Button>
                        </div>
                    </header>
                    <div className="relative flex min-h-0 flex-1">
                        <div
                            ref={scrollRef}
                            onScroll={(event) => {
                                sessionStorage.setItem(TV_SHOW_LIST_SCROLL_KEY, String(event.currentTarget.scrollTop));
                            }}
                            className="soft-scrollbar flex min-h-0 flex-1 flex-col overflow-y-auto p-5 pt-4 md:p-7 md:pt-6"
                        >
                            <div className="mb-5 flex items-center justify-between gap-3">
                                <div className="flex items-center gap-2 text-xs text-white/45">
                                    <span className="rounded-md border border-white/8 bg-white/5 px-2 py-1 font-medium tabular-nums text-white/75">{isLoading ? "—" : filteredOrderedTvShows.length}</span>
                                    <span>{activeFilterCount > 0 || preferences.query ? "results found in your library" : "titles in your library"}</span>
                                </div>
                                <div className="flex items-center gap-2">
                                    <Select
                                        value={preferences.layout}
                                        items={layoutItems}
                                        onValueChange={(value) => setPreferences({ ...preferences, layout: String(value) })}
                                    >
                                        <SelectTrigger className="h-8 w-40 rounded-lg border-white/8 bg-white/4 px-3 text-xs text-white/75 shadow-none hover:border-white/15 hover:bg-white/8">
                                            <SelectValue>
                                                {layoutItems.find((option) => option.value === preferences.layout)?.label.icon}
                                                {layoutItems.find((option) => option.value === preferences.layout)?.label.text}
                                            </SelectValue>
                                        </SelectTrigger>
                                        <SelectContent>
                                            {layoutItems.map((option) => (
                                                <SelectItem key={option.value} value={option.value!} className="flex items-center gap-2 text-white/75">
                                                    {option.label.icon}
                                                    {option.label.text}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    <Select
                                        items={sortItems}
                                        value={preferences.sortBy}
                                        onValueChange={(value) => setPreferences({ ...preferences, sortBy: String(value) })}
                                    >
                                        <SelectTrigger className="h-8 w-36 rounded-lg border-white/8 bg-white/4 px-3 text-xs text-white/75 shadow-none hover:border-white/15 hover:bg-white/8">
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {sortItems.map((option) => (
                                                <SelectItem key={option.value} value={option.value!}>{option.label}</SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon-sm"
                                        onClick={() => setPreferences({ ...preferences, sortDirection: preferences.sortDirection === "asc" ? "desc" : "asc" })}
                                        className="cursor-pointer h-9 w-9 border-white/8 bg-white/4 px-3 text-xs text-white/75 shadow-none hover:border-white/15 hover:bg-white/10 dark:bg-white/4 hover:text-white"
                                    >
                                        {preferences.sortDirection === "desc"
                                            ? <ArrowDownWideNarrow size={14} />
                                            : <ArrowUpWideNarrow size={14} />
                                        }
                                    </Button>
                                </div>
                            </div>
                            {(isLoading || isRefetching) && counts?.tvShows <= 0 && (
                                <div role="status" className="mb-5 flex items-center gap-3 rounded-xl border border-cyan-100/10 bg-cyan-100/4 px-4 py-3 text-xs text-white/60">
                                    <RefreshCw size={15} className="shrink-0 animate-spin text-cyan-100/60" />
                                    <p>
                                        If this is the first time you are loading your library, it may take approximately <span className="font-medium text-white/80">1 minute per 30 directories</span> to load.
                                    </p>
                                </div>
                            )}
                            <div className={`${preferences.layout === "poster" ? "grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3 md:gap-x-5 md:gap-y-8 xl:grid-cols-4 2xl:grid-cols-5" : preferences.layout === "compact" ? "grid grid-cols-3 gap-x-3 gap-y-5 sm:grid-cols-4 md:gap-x-4 md:gap-y-6 xl:grid-cols-5 2xl:grid-cols-6" : "flex flex-col gap-3"} relative min-h-0 flex-1`}>
                                {filteredOrderedTvShows.map((tvShow) => (
                                    <TvShowCard
                                        key={tvShow.id}
                                        tvShow={tvShow}
                                        onChangeTvShow={setTvShowForChange}
                                        onChangePoster={setTvShowForPosterChange}
                                        layout={preferences.layout}
                                    />
                                ))}
                                {!isLoading && !isRefetching && !error && filteredOrderedTvShows.length === 0 && (
                                    <div className="absolute inset-0 flex flex-col items-center justify-center rounded-2xl border border-dashed border-white/10 bg-white/2 text-center">
                                        <Search size={22} className="mb-3 text-white/25" />
                                        <p className="text-sm text-white/60">No TV shows match your search</p>
                                        <p className="mt-1 text-xs text-white/35">Try changing your search or filters.</p>
                                    </div>
                                )}
                                {(isLoading || isRefetching) && Array.from({ length: preferences.layout === "poster" || preferences.layout === "compact" ? 10 : 8 }, (_, index) => preferences.layout === "poster" || preferences.layout === "compact"
                                    ? (
                                        <div key={index} className="animate-pulse">
                                            <div className="aspect-2/3 rounded-xl border border-white/6 bg-white/4.5" />
                                            <div className="mt-3 h-3 w-3/4 rounded bg-white/[0.07]" />
                                            <div className="mt-2 h-2.5 w-1/2 rounded bg-white/5" />
                                        </div>
                                    ) : (
                                        <div key={index} className="h-32 animate-pulse rounded-2xl border border-white/6 bg-white/4.5" />
                                    )
                                )}
                                {error && (
                                    <div className="absolute inset-0 flex items-center justify-center rounded-xl border border-white/10 bg-white/4 p-6 text-center text-sm text-white/50">Your TV show library could not be loaded.</div>
                                )}
                            </div>
                        </div>
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            title="Go to top"
                            onClick={handleScrollToTop}
                            className="cursor-pointer absolute bottom-5 right-5 z-20 h-10 w-10 rounded-full border border-white/15 bg-zinc-900/90 text-white/70 shadow-xl backdrop-blur hover:bg-white/15 hover:text-white md:bottom-7 md:right-7"
                        >
                            <ArrowUp size={16} />
                        </Button>
                    </div>
                </main>
            </div>
            {tvShowForChange &&
                <TvShowSelectionModal
                    open={!!tvShowForChange}
                    onOpenChange={(open) => { if (!open) setTvShowForChange(null); }}
                    tvShow={tvShowForChange}
                    onClose={() => setTvShowForChange(null)}
                />
            }
            {showAddTvShowModal && (
                <ManualTvShowAdditionModal
                    open={showAddTvShowModal}
                    onOpenChange={setShowAddTvShowModal}
                />
            )}
            {tvShowForPosterChange &&
                <TvShowPosterSelectionModal
                    open={!!tvShowForPosterChange}
                    onOpenChange={(open) => { if (!open) setTvShowForPosterChange(null); }}
                    tvShow={tvShowForPosterChange}
                    onClose={() => setTvShowForPosterChange(null)}
                />
            }
        </>
    );
};

export default TvShowListPage;

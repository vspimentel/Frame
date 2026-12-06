import { useEffect, useState } from "react";
import { ArrowLeft, CalendarDays, ChevronRight, Clock3, Film, FolderOpen, Layers3, Link2, Save, Tv } from "lucide-react";
import { Button } from "#components/ui/button";
import { Checkbox } from "#components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "#components/ui/dialog";
import { Field, FieldLabel } from "#components/ui/field";
import { Input } from "#components/ui/input";
import { Anime } from "#types/anime";
import TMDBSelectionModal from "./tmdb-selection";

type EpisodePlaceholder = {
    number: number;
    title: string;
    airDate: string;
    duration: string;
};

type SeasonPlaceholder = {
    id: string;
    name: string;
    airDate: string;
    episodes: EpisodePlaceholder[];
};

type EpisodeGroupPlaceholder = {
    id: string;
    name: string;
    description: string;
    seasons: SeasonPlaceholder[];
};

const createSeason = (id: string, name: string, firstEpisode: number, episodeCount: number, airDate: string): SeasonPlaceholder => ({
    id,
    name,
    airDate,
    episodes: Array.from({ length: episodeCount }, (_, index) => ({
        number: firstEpisode + index,
        title: ["The Beginning of the Journey", "A Quiet Encounter", "The Old Keep", "A New Companion", "The Long Road", "An Unexpected Visit"][index % 6],
        airDate: `2024-${String(Math.floor(index / 4) + 1).padStart(2, "0")}-${String((index % 4) * 6 + 3).padStart(2, "0")}`,
        duration: "24 min",
    })),
});

const createOfficialSeasons = (episodeCount: number) => {
    const firstSeasonCount = Math.ceil(episodeCount / 2);
    const secondSeasonCount = episodeCount - firstSeasonCount;
    const seasons = [createSeason("official-s1", "Season 1", 1, firstSeasonCount, "2024")];
    if (secondSeasonCount > 0) seasons.push(createSeason("official-s2", "Season 2", firstSeasonCount + 1, secondSeasonCount, "2025"));
    return seasons;
};

const createEpisodeGroups = (episodeCount: number): EpisodeGroupPlaceholder[] => {
    const firstPartCount = Math.ceil(episodeCount / 2);
    const secondPartCount = episodeCount - firstPartCount;
    const streamingSeasons = [createSeason("streaming-s1", "Part 1", 1, firstPartCount, "2024")];
    if (secondPartCount > 0) streamingSeasons.push(createSeason("streaming-s2", "Part 2", firstPartCount + 1, secondPartCount, "2025"));

    return [
        { id: "group-1", name: "Official order", description: "Episodes grouped by the original broadcast seasons", seasons: createOfficialSeasons(episodeCount).map((season) => ({ ...season, id: `group-official-${season.id}` })) },
        { id: "group-2", name: "Streaming collection", description: "A reordered collection provided by TMDB", seasons: streamingSeasons },
    ];
};

const createLocalVideoFiles = (episodeCount: number) => Array.from({ length: episodeCount }, (_, index) => {
    const number = index + 1;
    const episodeCode = String(number).padStart(2, "0");
    const title = ["The Journey Begins", "A Quiet Encounter", "The Old Keep", "A New Companion", "The Long Road", "An Unexpected Visit"][index % 6];
    return {
        id: `local-${number}`,
        filename: `Anime - S01E${episodeCode} - ${title}.mkv`,
        defaultTitle: title,
    };
});

type EpisodeSourceTab = "seasons" | "groups" | "files";

const sourceTabs: { id: EpisodeSourceTab; label: string; icon: typeof Tv }[] = [
    { id: "seasons", label: "TMDB seasons", icon: Tv },
    { id: "groups", label: "Episode groups", icon: Layers3 },
    { id: "files", label: "Local files", icon: FolderOpen },
];

function EpisodeRangePanel({ season, onBack, backLabel, selectedEpisodes, onToggleEpisode, onSelectRange }: {
    season: SeasonPlaceholder;
    onBack: () => void;
    backLabel: string;
    selectedEpisodes: Record<string, boolean>;
    onToggleEpisode: (episodeKey: string) => void;
    onSelectRange: (season: SeasonPlaceholder, start: number, end: number) => void;
}) {
    const [rangeStart, setRangeStart] = useState("1");
    const [rangeEnd, setRangeEnd] = useState(String(season.episodes.length));

    return (
        <div>
            <Button type="button" variant="ghost" size="sm" onClick={onBack} className="mb-3 -ml-2 h-8 gap-1.5 rounded-lg px-2 text-xs text-white/50 hover:bg-white/8 hover:text-white">
                <ArrowLeft size={14} /> {backLabel}
            </Button>
            <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
                <div>
                    <p className="text-[10px] font-medium uppercase tracking-[.16em] text-cyan-100/55">Episode list</p>
                    <h3 className="mt-1 text-lg font-medium text-white/85">{season.name}</h3>
                </div>
                <div className="grid w-full grid-cols-2 gap-2 sm:w-64">
                    <Field>
                        <FieldLabel htmlFor="episode-range-from">From episode</FieldLabel>
                        <Input id="episode-range-from" type="number" min={1} max={season.episodes.length} value={rangeStart} onChange={(event) => {
                            const value = event.target.value;
                            setRangeStart(value);
                            onSelectRange(season, Number(value) || 1, Number(rangeEnd) || season.episodes.length);
                        }} className="h-8 border-white/10 bg-white/4 text-xs text-white/80" />
                    </Field>
                    <Field>
                        <FieldLabel htmlFor="episode-range-to">To episode</FieldLabel>
                        <Input id="episode-range-to" type="number" min={1} max={season.episodes.length} value={rangeEnd} onChange={(event) => {
                            const value = event.target.value;
                            setRangeEnd(value);
                            onSelectRange(season, Number(rangeStart) || 1, Number(value) || season.episodes.length);
                        }} className="h-8 border-white/10 bg-white/4 text-xs text-white/80" />
                    </Field>
                </div>
            </div>
            <div className="space-y-1">
                {season.episodes.map((episode) => {
                    const episodeKey = `${season.id}-${episode.number}`;
                    const selected = Boolean(selectedEpisodes[episodeKey]);
                    return (
                        <div key={episodeKey} className={`flex min-w-0 items-center gap-3 rounded-lg border px-3 py-2 transition-colors ${selected ? "border-cyan-100/25 bg-cyan-100/[0.07]" : "border-white/6 bg-white/[0.025] hover:bg-white/[0.045]"}`}>
                            <Checkbox id={episodeKey} checked={selected} onCheckedChange={() => onToggleEpisode(episodeKey)} />
                            <label htmlFor={episodeKey} className="flex min-w-0 flex-1 cursor-pointer items-center gap-3">
                                <span className="w-7 shrink-0 text-xs tabular-nums text-white/35">{String(episode.number).padStart(2, "0")}</span>
                                <span className="min-w-0 flex-1 truncate text-xs text-white/75" title={episode.title}>{episode.title}</span>
                                <span className="hidden shrink-0 items-center gap-1 text-[10px] text-white/35 sm:inline-flex"><CalendarDays size={11} />{episode.airDate}</span>
                                <span className="shrink-0 text-[10px] text-white/40">{episode.duration}</span>
                            </label>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}

export default function AnimeEpisodeSourceSelectionModal({
    open,
    onOpenChange,
    anime,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    anime: Anime;
}) {
    const [tmdbMatch, setTmdbMatch] = useState({ tmdbId: anime.tmdbId, tmdbTitle: anime.tmdbTitle });
    const expectedEpisodeCount = anime.episodes;
    const placeholderEpisodeCount = Math.max(expectedEpisodeCount ?? 12, 1);
    const officialSeasons = createOfficialSeasons(placeholderEpisodeCount);
    const episodeGroups = createEpisodeGroups(placeholderEpisodeCount);
    const localVideoFiles = createLocalVideoFiles(placeholderEpisodeCount);
    const [activeTab, setActiveTab] = useState<EpisodeSourceTab>("seasons");
    const [selectedSeason, setSelectedSeason] = useState<SeasonPlaceholder | null>(null);
    const [selectedGroup, setSelectedGroup] = useState<EpisodeGroupPlaceholder | null>(null);
    const [selectedGroupSeason, setSelectedGroupSeason] = useState<SeasonPlaceholder | null>(null);
    const [selectedEpisodes, setSelectedEpisodes] = useState<Record<string, boolean>>({});
    const [selectedLocalFiles, setSelectedLocalFiles] = useState<Record<string, boolean>>({});
    const [localFileTitles, setLocalFileTitles] = useState<Record<string, string>>(() => Object.fromEntries(localVideoFiles.map((file) => [file.id, file.defaultTitle])));
    const [openTMDBSelection, setOpenTMDBSelection] = useState(false);
    const selectedEpisodeCount = activeTab === "files"
        ? Object.values(selectedLocalFiles).filter(Boolean).length
        : Object.values(selectedEpisodes).filter(Boolean).length;
    const canSaveSelection = expectedEpisodeCount !== null && expectedEpisodeCount > 0 && selectedEpisodeCount === expectedEpisodeCount;

    useEffect(() => {
        setTmdbMatch({ tmdbId: anime.tmdbId, tmdbTitle: anime.tmdbTitle });
    }, [anime.id, anime.tmdbId, anime.tmdbTitle]);

    const handleTabChange = (tab: EpisodeSourceTab) => {
        setActiveTab(tab);
        setSelectedSeason(null);
        setSelectedGroup(null);
        setSelectedGroupSeason(null);
        setSelectedEpisodes({});
        setSelectedLocalFiles({});
    };

    const handleToggleEpisode = (episodeKey: string) => {
        setSelectedEpisodes((current) => ({ ...current, [episodeKey]: !current[episodeKey] }));
    };

    const handleOpenSeason = (season: SeasonPlaceholder, openSeason: (season: SeasonPlaceholder) => void) => {
        setSelectedEpisodes((current) => {
            const next = { ...current };
            season.episodes.forEach((episode) => {
                const key = `${season.id}-${episode.number}`;
                if (!(key in next)) next[key] = true;
            });
            return next;
        });
        openSeason(season);
    };

    const handleSelectEpisodeRange = (season: SeasonPlaceholder, start: number, end: number) => {
        const first = Math.max(1, Math.min(start, end));
        const last = Math.min(season.episodes.length, Math.max(start, end));
        setSelectedEpisodes((current) => {
            const next = { ...current };
            season.episodes.forEach((episode, index) => {
                const key = `${season.id}-${episode.number}`;
                if (index + 1 >= first && index + 1 <= last) next[key] = true;
                else next[key] = false;
            });
            return next;
        });
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="grid h-[min(94vh,900px)] max-h-[94vh] w-[min(94vw,920px)] max-w-none grid-rows-[auto_minmax(0,1fr)_auto] gap-0 overflow-hidden rounded-2xl border border-white/10 bg-zinc-950/95 p-0 text-white shadow-2xl backdrop-blur-xl sm:max-w-none">
                <DialogHeader className="border-b border-white/10 px-6 pb-4 pt-5">
                    <div className="mb-2 flex items-center gap-2 text-xs font-medium uppercase tracking-[.18em] text-white/45">
                        <Film size={15} /> Episode sources
                    </div>
                    <DialogTitle className="text-xl font-light tracking-tight">Review episode list</DialogTitle>
                    <DialogDescription className="mt-1 text-sm text-white/45">Choose episode information for <span className="text-white/75">{anime.title || anime.folder || "Untitled anime"}</span></DialogDescription>
                    {tmdbMatch.tmdbId && (
                        <p className="mt-1 text-xs text-white/40">
                            TMDB images for{" "}
                            <span className="pr-1 text-white/70">{tmdbMatch.tmdbTitle || anime.title}</span>
                            <span>·</span>{" "}
                            <Button
                                type="button"
                                variant="ghost"
                                size="xs"
                                onClick={() => setOpenTMDBSelection(true)}
                                className="h-auto rounded-sm px-1 py-0 text-xs text-cyan-100/65 hover:bg-white/5 hover:text-cyan-100"
                            >
                                Choose another TMDB entry
                            </Button>
                        </p>
                    )}
                </DialogHeader>

                <div className="flex min-h-0 flex-col overflow-hidden">
                    <div role="tablist" aria-label="Episode sources" className="grid shrink-0 grid-cols-3 gap-2 border-b border-white/8 px-5 py-2 md:px-6">
                        {sourceTabs.map(({ id, label, icon: Icon }) => (
                            <Button
                                key={id}
                                type="button"
                                role="tab"
                                aria-selected={activeTab === id}
                                variant="ghost"
                                onClick={() => handleTabChange(id)}
                                className={`h-10 gap-2 rounded-lg border px-2 text-[11px] sm:text-xs ${activeTab === id ? "border-cyan-100/20 bg-cyan-100/8 text-cyan-50" : "border-white/8 bg-white/3 text-white/45 hover:bg-white/8 hover:text-white/75"}`}
                            >
                                <Icon size={14} /> <span className="truncate">{label}</span>
                            </Button>
                        ))}
                    </div>

                    <div className="soft-scrollbar min-h-0 flex-1 overflow-y-auto p-4 md:p-5" role="tabpanel">
                        {activeTab === "seasons" && (
                            !tmdbMatch.tmdbId ? (
                                <TMDBFallback onChoose={() => setOpenTMDBSelection(true)} />
                            ) : selectedSeason ? (
                                <EpisodeRangePanel season={selectedSeason} onBack={() => setSelectedSeason(null)} backLabel="All seasons" selectedEpisodes={selectedEpisodes} onToggleEpisode={handleToggleEpisode} onSelectRange={handleSelectEpisodeRange} />
                            ) : (
                                <div>
                                    <div className="mb-4">
                                        <h3 className="text-sm font-medium text-white/80">Official seasons</h3>
                                        <p className="mt-1 text-xs text-white/40">Select a season to review its episodes.</p>
                                    </div>
                                    <div className="grid gap-2 sm:grid-cols-2">
                                        {officialSeasons.map((season) => (
                                            <button key={season.id} type="button" onClick={() => handleOpenSeason(season, setSelectedSeason)} className="flex items-center justify-between gap-3 rounded-xl border border-white/8 bg-white/3 p-4 text-left transition hover:border-white/15 hover:bg-white/6">
                                                <span className="min-w-0">
                                                    <span className="block truncate text-sm font-medium text-white/80">{season.name}</span>
                                                    <span className="mt-1 block text-[11px] text-white/40">{season.episodes.length} episodes · {season.airDate}</span>
                                                </span>
                                                <ChevronRight size={16} className="shrink-0 text-white/30" />
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )
                        )}

                        {activeTab === "groups" && (
                            !tmdbMatch.tmdbId ? (
                                <TMDBFallback onChoose={() => setOpenTMDBSelection(true)} />
                            ) : selectedGroupSeason ? (
                                <EpisodeRangePanel season={selectedGroupSeason} onBack={() => setSelectedGroupSeason(null)} backLabel={selectedGroup?.name || "Episode groups"} selectedEpisodes={selectedEpisodes} onToggleEpisode={handleToggleEpisode} onSelectRange={handleSelectEpisodeRange} />
                            ) : selectedGroup ? (
                                <div>
                                    <Button type="button" variant="ghost" size="sm" onClick={() => setSelectedGroup(null)} className="mb-4 -ml-2 h-8 gap-1.5 rounded-lg px-2 text-xs text-white/50 hover:bg-white/8 hover:text-white">
                                        <ArrowLeft size={14} /> All groups
                                    </Button>
                                    <div className="mb-4">
                                        <h3 className="text-sm font-medium text-white/80">{selectedGroup.name}</h3>
                                        <p className="mt-1 text-xs text-white/40">Choose a season in this group.</p>
                                    </div>
                                    <div className="grid gap-2 sm:grid-cols-2">
                                        {selectedGroup.seasons.map((season) => (
                                            <button key={season.id} type="button" onClick={() => handleOpenSeason(season, setSelectedGroupSeason)} className="flex items-center justify-between gap-3 rounded-xl border border-white/8 bg-white/3 p-4 text-left transition hover:border-white/15 hover:bg-white/6">
                                                <span>
                                                    <span className="block text-sm font-medium text-white/80">{season.name}</span>
                                                    <span className="mt-1 block text-[11px] text-white/40">{season.episodes.length} episodes · {season.airDate}</span>
                                                </span>
                                                <ChevronRight size={16} className="shrink-0 text-white/30" />
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            ) : (
                                <div>
                                    <div className="mb-4">
                                        <h3 className="text-sm font-medium text-white/80">Episode groups</h3>
                                        <p className="mt-1 text-xs text-white/40">Browse alternate episode orders and their seasons.</p>
                                    </div>
                                    <div className="space-y-2">
                                        {episodeGroups.map((group) => (
                                            <button key={group.id} type="button" onClick={() => {
                                                setSelectedEpisodes({});
                                                setSelectedGroup(group);
                                            }} className="flex w-full items-center justify-between gap-3 rounded-xl border border-white/8 bg-white/3 p-3 text-left transition hover:border-white/15 hover:bg-white/6">
                                                <span className="min-w-0">
                                                    <span className="block truncate text-sm font-medium text-white/80">{group.name}</span>
                                                    <span className="mt-1 block truncate text-[11px] text-white/40">{group.description}</span>
                                                </span>
                                                <ChevronRight size={16} className="shrink-0 text-white/30" />
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )
                        )}

                        {activeTab === "files" && (
                            <div>
                                <div className="mb-4 flex items-start gap-3">
                                    <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-white/8 bg-white/4 text-cyan-100/60"><FolderOpen size={15} /></div>
                                    <div className="min-w-0">
                                        <h3 className="text-sm font-medium text-white/80">Video files in folder</h3>
                                        <p className="mt-1 truncate text-[11px] text-white/40" title={anime.folder || undefined}>{anime.folder || "Anime folder not assigned"}</p>
                                    </div>
                                </div>
                                <div className="space-y-2">
                                    {localVideoFiles.map((file) => {
                                        const checkboxId = `local-video-${file.id}`;
                                        const titleId = `local-title-${file.id}`;
                                        return (
                                            <div key={file.id} className={`flex items-start gap-3 rounded-xl border p-3 transition-colors ${selectedLocalFiles[file.id] ? "border-cyan-100/25 bg-cyan-100/[0.07]" : "border-white/8 bg-white/3"}`}>
                                                <Checkbox
                                                    id={checkboxId}
                                                    checked={Boolean(selectedLocalFiles[file.id])}
                                                    onCheckedChange={(checked) => setSelectedLocalFiles((current) => ({ ...current, [file.id]: checked === true }))}
                                                    className="mt-1"
                                                />
                                                <div className="min-w-0 flex-1">
                                                    <label htmlFor={checkboxId} className="mb-2 block cursor-pointer truncate text-xs text-white/65" title={file.filename}>{file.filename}</label>
                                                    <Field>
                                                        <FieldLabel htmlFor={titleId}>Episode title</FieldLabel>
                                                        <Input id={titleId} value={localFileTitles[file.id] || ""} onChange={(event) => setLocalFileTitles((current) => ({ ...current, [file.id]: event.target.value }))} className="h-8 border-white/10 bg-black/15 text-xs text-white/75" />
                                                    </Field>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        )}
                    </div>
                </div>
                <DialogFooter className="items-center justify-between border-t border-white/10 px-5 py-3 md:px-6">
                    <p className="text-[11px] text-white/40">
                        {selectedEpisodeCount} of {expectedEpisodeCount ?? "—"} episodes selected
                    </p>
                    <Button
                        type="button"
                        onClick={() => onOpenChange(false)}
                        disabled={!canSaveSelection}
                        className="h-9 gap-2 rounded-lg bg-cyan-100 px-4 text-xs font-medium text-zinc-950 hover:bg-cyan-50 disabled:bg-white/5 disabled:text-white/25"
                    >
                        <Save size={14} /> Save selection
                    </Button>
                </DialogFooter>
            </DialogContent>
            {openTMDBSelection && (
                <TMDBSelectionModal
                    open={openTMDBSelection}
                    onOpenChange={setOpenTMDBSelection}
                    onClose={() => setOpenTMDBSelection(false)}
                    anime={anime}
                    onAnimeSelected={(tmdbId, tmdbTitle) => setTmdbMatch({ tmdbId, tmdbTitle })}
                />
            )}
        </Dialog>
    );
}

function TMDBFallback({ onChoose }: { onChoose: () => void }) {
    return (
        <div className="flex min-h-full flex-col items-center justify-center px-6 py-12 text-center">
            <div className="mb-4 flex size-11 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-white/45">
                <Link2 size={19} />
            </div>
            <h3 className="text-sm font-medium text-white/80">TMDB ID has not been assigned or does not exist</h3>
            <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-white/45">
                Search for a TMDB entry to browse official seasons and episode groups.
            </p>
            <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={onChoose}
                className="mt-4 rounded-lg border border-white/10 bg-white/5 text-white/70 hover:bg-white/10 hover:text-white"
            >
                Assign TMDB ID
            </Button>
        </div>
    );
}

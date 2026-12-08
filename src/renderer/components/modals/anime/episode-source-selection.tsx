import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, CalendarDays, ChevronRight, Clock3, Film, FolderOpen, Layers3, Link2, LoaderCircle, LucideIcon, Save, SearchX, Tv } from "lucide-react";
import { Button } from "#components/ui/button";
import { Checkbox } from "#components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "#components/ui/dialog";
import { Field, FieldLabel } from "#components/ui/field";
import { Input } from "#components/ui/input";
import { Anime } from "#types/anime";
import TMDBSelectionModal from "./tmdb-selection";
import { TMDBEpisode, TMDBEpisodeGroup, TMDBGroup, TMDBSeason } from "../../../../main/types/tmdb";
import { useGetTvSeasons } from "#hooks/services/tv/useGetTvShowSeasons";
import { useGetTvEpisodeGroups } from "#hooks/services/tv/useGetTvShowEpisodeGroups";
import { useGetTvEpisodes } from "#hooks/services/tv/useGetTvShowEpisodes";
import { formatDateShort, showToast } from "#utils/common";
import { useGetTvEpisodeGroup } from "#hooks/services/tv/useGetTvShowEpisodeGroupEpisodes";
import { useGetLocalEpisodeFiles } from "#hooks/services/anime/useGetLocalEpisodeFiles";
import { useChangeAnimeEpisodeSource } from "#hooks/actions/anime/useChangeAnimeEpisodeSource";

const TMDBFallback = ({ onChoose }: { onChoose: () => void }) => {
    return (
        <div className="flex h-full min-h-full flex-col items-center justify-center px-6 py-12 text-center">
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

const LoadingFallback = ({ label }: { label: string }) => (
    <div className="flex h-full min-h-56 w-full flex-col items-center justify-center gap-3 rounded-xl border border-white/8 bg-white/2.5 text-center">
        <LoaderCircle size={20} className="animate-spin text-cyan-100/65" />
        <p className="text-xs text-white/45">Loading {label}...</p>
    </div>
);

const EmptyResultsFallback = ({ title, description }: { title: string; description: string }) => (
    <div className="flex h-full min-h-56 w-full flex-col items-center justify-center rounded-xl border border-white/8 bg-white/2.5 px-6 text-center">
        <div className="mb-3 flex size-10 items-center justify-center rounded-lg border border-white/8 bg-white/4 text-white/40">
            <SearchX size={17} />
        </div>
        <h3 className="text-sm font-medium text-white/75">{title}</h3>
        <p className="mt-1 max-w-sm text-xs leading-relaxed text-white/40">{description}</p>
    </div>
);

const sourceTabs: { id: string; label: string; icon: LucideIcon }[] = [
    { id: "seasons", label: "Seasons", icon: Tv },
    { id: "groups", label: "Episode groups", icon: Layers3 },
    { id: "files", label: "Local files", icon: FolderOpen },
];

const EpisodeRangePanel = ({ seasonName, episodes, onBack, backLabel, selectedEpisodes, onToggleEpisode, onSelectRange }: {
    seasonName: string;
    episodes: TMDBEpisode[];
    onBack: () => void;
    backLabel: string;
    selectedEpisodes: Record<string, boolean>;
    onToggleEpisode: (episodeKey: string) => void;
    onSelectRange: (episodes: TMDBEpisode[], start: number, end: number) => void;
}) => {
    const [rangeStart, setRangeStart] = useState("1");
    const [rangeEnd, setRangeEnd] = useState(String(episodes.length));

    useEffect(() => {
        onSelectRange(episodes, 1, episodes.length);
    }, [episodes]);

    return (
        <div>
            <Button
                variant="ghost"
                size="sm"
                onClick={onBack}
                className="mb-3 -ml-2 h-8 gap-1.5 rounded-lg px-2 text-xs text-white/50 hover:bg-white/8 hover:text-white"
            >
                <ArrowLeft size={14} /> {backLabel}
            </Button>
            <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
                <div>
                    <p className="text-[10px] font-medium uppercase tracking-[.16em] text-cyan-100/55">Episode list</p>
                    <h3 className="mt-1 text-lg font-medium text-white/85">{seasonName}</h3>
                </div>
                <div className="grid w-full grid-cols-2 gap-2 sm:w-64">
                    <Field>
                        <FieldLabel htmlFor="episode-range-from">From episode</FieldLabel>
                        <Input
                            type="number"
                            min={1} max={episodes.length}
                            value={rangeStart}
                            onChange={(event) => {
                                const value = event.target.value;
                                setRangeStart(value);
                                onSelectRange(episodes, Number(value) || 1, Number(rangeEnd) || episodes.length);
                            }}
                            className="h-8 border-white/10 bg-white/4 text-xs text-white/80"
                        />
                    </Field>
                    <Field>
                        <FieldLabel htmlFor="episode-range-to">To episode</FieldLabel>
                        <Input
                            type="number"
                            min={1} max={episodes.length}
                            value={rangeEnd}
                            onChange={(event) => {
                                const value = event.target.value;
                                setRangeEnd(value);
                                onSelectRange(episodes, Number(rangeStart) || 1, Number(value) || episodes.length);
                            }}
                            className="h-8 border-white/10 bg-white/4 text-xs text-white/80"
                        />
                    </Field>
                </div>
            </div>
            <div className="space-y-1">
                {episodes.map((episode) => {
                    const episodeKey = String(episode.id);
                    const selected = Boolean(selectedEpisodes[episodeKey]);
                    return (
                        <div key={episodeKey} className={`flex min-w-0 items-center gap-3 rounded-lg border px-3 py-2 transition-colors ${selected ? "border-cyan-100/25 bg-cyan-100/[0.07]" : "border-white/6 bg-white/2.5 hover:bg-white/4.5"}`}>
                            <Checkbox checked={selected} onCheckedChange={() => onToggleEpisode(episodeKey)} />
                            <label htmlFor={episodeKey} className="flex min-w-0 flex-1 cursor-pointer items-center gap-3">
                                <span className="w-7 shrink-0 text-xs tabular-nums text-white/35">{String(episode.episode_number).padStart(2, "0")}</span>
                                <span className="min-w-0 flex-1 truncate text-xs text-white/75" title={episode.name}>{episode.name}</span>
                                <span className="hidden shrink-0 items-center gap-1 text-[10px] text-white/35 sm:inline-flex">
                                    <CalendarDays size={11} /> {formatDateShort(episode.air_date)}
                                </span>
                                <span className="hidden shrink-0 items-center gap-1 text-[10px] text-white/35 sm:inline-flex">
                                    <Clock3 size={11} />{episode.runtime} min
                                </span>
                            </label>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}

export default function AnimeEpisodeSourceSelectionModal({ open, onOpenChange, anime }: { open: boolean; onOpenChange: (open: boolean) => void; anime: Anime }) {
    const [format, setFormat] = useState(anime.format);
    const [tmdbMatch, setTmdbMatch] = useState({ tmdbId: anime.tmdbId, tmdbTitle: anime.tmdbTitle });

    const { data: seasons, isLoading: seasonsLoading } = useGetTvSeasons(tmdbMatch.tmdbId || 0);
    const { data: episodeGroups, isLoading: groupsLoading } = useGetTvEpisodeGroups(tmdbMatch.tmdbId || 0);
    const { data: localVideoFiles, isLoading: localFilesLoading } = useGetLocalEpisodeFiles(anime.id);

    const [activeTab, setActiveTab] = useState<string>("seasons");

    const handleTabChange = (tab: string) => {
        setActiveTab(tab);
        setSelectedSeason(null);
        setSelectedEpisodeGroup(null);
        setSelectedGroup(null);
        setSelectedEpisodes({});
        setSelectedLocalFiles({});
    };

    const [selectedSeason, setSelectedSeason] = useState<TMDBSeason | null>(null);
    const [selectedEpisodeGroup, setSelectedEpisodeGroup] = useState<TMDBEpisodeGroup | null>(null);
    const [selectedGroup, setSelectedGroup] = useState<TMDBGroup | null>(null);

    const [selectedEpisodes, setSelectedEpisodes] = useState<Record<string, boolean>>({});

    const seasonQuery = useGetTvEpisodes(tmdbMatch.tmdbId || undefined, selectedSeason?.season_number);
    const groupQuery = useGetTvEpisodeGroup(selectedEpisodeGroup?.id);

    const episodeList: TMDBEpisode[] | null =
        activeTab === "seasons" ? seasonQuery.data ?? null :
            activeTab === "groups" ? selectedGroup?.episodes ?? null :
                null;

    const episodesLoading =
        activeTab === "seasons" ? seasonQuery.isLoading :
            activeTab === "groups" ? groupQuery.isLoading :
                false;

    const handleToggleEpisode = (episodeKey: string) => {
        setSelectedEpisodes((current) => ({ ...current, [episodeKey]: !current[episodeKey] }));
    };

    const [selectedLocalFiles, setSelectedLocalFiles] = useState<Record<string, boolean>>({});
    const [localFileTitles, setLocalFileTitles] = useState<Record<string, string>>({});
    const [localFileNumbers, setLocalFileNumbers] = useState<Record<string, string>>({});

    useEffect(() => {
        if (!localVideoFiles) return;

        setLocalFileTitles(() =>
            Object.fromEntries(localVideoFiles.map((file) => [file, file.split(".").slice(0, -1).join(".")]))
        );
        setLocalFileNumbers(() =>
            Object.fromEntries(localVideoFiles.map((file, index) => [file, String(index + 1)]))
        );
    }, [localVideoFiles]);

    const handleSelectEpisodeRange = useCallback((episodes: TMDBEpisode[], start: number, end: number) => {
        const first = Math.max(1, Math.min(start, end));
        const last = Math.min(episodes.length, Math.max(start, end));
        setSelectedEpisodes((current) => {
            const selectedEpisodes = { ...current };
            episodes.forEach((episode, index) => {
                const key = String(episode.id);
                if (index + 1 >= first && index + 1 <= last) selectedEpisodes[key] = true;
                else selectedEpisodes[key] = false;
            });
            return selectedEpisodes;
        });
    }, []);

    const selectedEpisodeCount = activeTab === "files"
        ? Object.values(selectedLocalFiles).filter(Boolean).length
        : Object.values(selectedEpisodes).filter(Boolean).length;


    const canSaveSelection = !anime.anilistId || selectedEpisodeCount === anime.episodes;
    const changeAnimeEpisodeSource = useChangeAnimeEpisodeSource();

    const handleSaveSelection = async () => {
        if (!canSaveSelection) return;

        let data = {};

        if (activeTab === "seasons") {
            const episodes = Object.entries(selectedEpisodes)
                .filter(([_, selected]) => selected)
                .map(([key, _]) => key);

            data = {
                type: "season",
                season: selectedSeason?.season_number,
                episodes,
            }
        } else if (activeTab === "groups") {
            const episodes = Object.entries(selectedEpisodes)
                .filter(([_, selected]) => selected)
                .map(([key, _]) => key);

            data = {
                type: "group",
                episodeGroup: selectedEpisodeGroup?.id,
                group: selectedGroup?.order,
                episodes,
            };
        } else if (activeTab === "files") {
            const episodes = Object.entries(selectedLocalFiles)
                .filter(([_, selected]) => selected)
                .map(([file, _]) => {
                    const title = localFileTitles[file] || file;
                    const number = localFileNumbers[file] || "";
                    return { file, title, number };
                });

            data = {
                type: "local",
                episodes,
            }
        }

        try {
            const jsonData = JSON.stringify(data);
            const result = await changeAnimeEpisodeSource.mutateAsync({ animeId: anime.id, data: jsonData });
            showToast({
                title: "Local image selected",
                message: result.message,
                type: result.success ? "success" : "error",
            });
            onOpenChange(false);

        } catch (error) {
            showToast({
                title: "Local image not selected",
                message: error instanceof Error ? error.message : "An unexpected error occurred",
                type: "error",
            });
        }
    }

    const [openTMDBSelection, setOpenTMDBSelection] = useState(false);

    const addScrollbar = activeTab == "seasons" && seasons && seasons.length >= 7
        || activeTab == "seasons" && selectedSeason && episodeList && episodeList.length >= 6
        || activeTab == "groups" && episodeGroups && episodeGroups.length >= 3
        || activeTab == "groups" && selectedGroup && selectedGroup.episodes.length >= 5
        || activeTab == "groups" && selectedEpisodeGroup && episodeList && episodeList.length >= 5
        || activeTab == "files" && localVideoFiles && localVideoFiles.length >= 3;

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
                                type="button" variant="ghost"
                                onClick={() => handleTabChange(id)}
                                className={`h-10 gap-2 rounded-lg border px-2 text-[11px] sm:text-xs ${activeTab === id ? "border-cyan-100/20 bg-cyan-100/8 text-cyan-50" : "border-white/8 bg-white/3 text-white/45 hover:bg-white/8 hover:text-white/75"}`}
                            >
                                <Icon size={14} /> <span className="truncate">{label}</span>
                            </Button>
                        ))}
                    </div>
                    <div className={`min-h-0 flex-1 overflow-y-auto p-4 md:p-5 ${addScrollbar ? "soft-scrollbar" : ""}`}>
                        {activeTab === "seasons" && (
                            !tmdbMatch.tmdbId ? (
                                <TMDBFallback onChoose={() => setOpenTMDBSelection(true)} />
                            ) : selectedSeason ? (
                                <>
                                    {episodesLoading ? (
                                        <LoadingFallback label="episodes" />
                                    ) : episodeList?.length ? (
                                        <EpisodeRangePanel
                                            seasonName={selectedSeason.name}
                                            episodes={episodeList}
                                            onBack={() => {
                                                setSelectedEpisodeGroup(null);
                                                setSelectedSeason(null);
                                            }}
                                            backLabel="All seasons"
                                            selectedEpisodes={selectedEpisodes}
                                            onToggleEpisode={handleToggleEpisode}
                                            onSelectRange={handleSelectEpisodeRange}
                                        />
                                    ) : (
                                        <EmptyResultsFallback title="No episodes found" description="This season does not have any episode results to display." />
                                    )}
                                </>
                            ) : (
                                <div className="flex h-full min-h-full flex-col">
                                    <div className="mb-4 shrink-0">
                                        <h3 className="text-sm font-medium text-white/80">Official seasons</h3>
                                        <p className="mt-1 text-xs text-white/40">Select a season to select its episodes.</p>
                                    </div>
                                    <div className="min-h-0 flex-1">
                                        {seasonsLoading ? (
                                            <LoadingFallback label="seasons" />
                                        ) : seasons?.length ? (
                                            <div className="grid gap-2 sm:grid-cols-2">
                                                {seasons.map((season) => (
                                                    <button
                                                        key={season.id}
                                                        onClick={() => setSelectedSeason(season)}
                                                        className="flex items-center justify-between gap-3 rounded-xl border border-white/8 bg-white/3 p-4 text-left transition hover:border-white/15 hover:bg-white/6"
                                                    >
                                                        <span className="min-w-0">
                                                            <span className="block truncate text-sm font-medium text-white/80">{season.name}</span>
                                                            <span className="mt-1 block text-[11px] text-white/40">{season.episode_count} episodes · {formatDateShort(season.air_date)}</span>
                                                        </span>
                                                        <ChevronRight size={16} className="shrink-0 text-white/30" />
                                                    </button>
                                                ))}
                                            </div>
                                        ) : (
                                            <EmptyResultsFallback title="No seasons found" description="TMDB did not return any seasons for this entry." />
                                        )}
                                    </div>
                                </div>
                            )
                        )}

                        {activeTab === "groups" && (
                            !tmdbMatch.tmdbId ? (
                                <TMDBFallback onChoose={() => setOpenTMDBSelection(true)} />
                            ) : selectedGroup ? (
                                episodesLoading ? (
                                    <LoadingFallback label="group episodes" />
                                ) : episodeList?.length ? (
                                    <EpisodeRangePanel
                                        seasonName={selectedGroup.name}
                                        episodes={episodeList}
                                        onBack={() => {
                                            setSelectedEpisodeGroup(null);
                                            setSelectedGroup(null)
                                        }}
                                        backLabel={selectedEpisodeGroup?.name || "Episode groups"}
                                        selectedEpisodes={selectedEpisodes}
                                        onToggleEpisode={handleToggleEpisode}
                                        onSelectRange={handleSelectEpisodeRange}
                                    />
                                ) : (
                                    <EmptyResultsFallback title="No episodes found" description="This group does not contain any episode results." />
                                )
                            ) : selectedEpisodeGroup ? (
                                <div className="flex h-full min-h-full flex-col">
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => setSelectedEpisodeGroup(null)}
                                        className="mb-3 -ml-2 h-8 w-fit gap-1.5 rounded-lg px-2 text-xs text-white/50 hover:bg-white/8 hover:text-white"
                                    >
                                        <ArrowLeft size={14} /> All episode groups
                                    </Button>
                                    <div className="mb-4 shrink-0">
                                        <h3 className="text-sm font-medium text-white/80">{selectedEpisodeGroup.name}</h3>
                                        {selectedEpisodeGroup.description && (
                                            <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-white/40">{selectedEpisodeGroup.description}</p>
                                        )}
                                        <p className="mt-2 text-[11px] text-white/35">
                                            {selectedEpisodeGroup.group_count} groups · {selectedEpisodeGroup.episode_count} episodes
                                        </p>
                                    </div>
                                    <div className="min-h-0 flex-1">
                                        {groupQuery.isLoading ? (
                                            <LoadingFallback label="groups" />
                                        ) : groupQuery.data?.groups.length ? (
                                            <div className="grid gap-2 sm:grid-cols-2">
                                                {groupQuery.data.groups.map((group) => {
                                                    return (
                                                        <button
                                                            key={`${group.order}-${group.name}`}
                                                            type="button"
                                                            onClick={() => {
                                                                setSelectedEpisodes({});
                                                                setSelectedGroup(group);
                                                            }}
                                                            className="flex min-w-0 items-center justify-between gap-3 rounded-xl border border-white/8 bg-white/3 p-4 text-left transition hover:border-white/15 hover:bg-white/6"
                                                        >
                                                            <span className="min-w-0">
                                                                <span className="block truncate text-sm font-medium text-white/80">{group.name}</span>
                                                                <span className="mt-1 block text-[11px] text-white/40">
                                                                    Group {group.order} · {group.episodes.length} episodes
                                                                </span>
                                                            </span>
                                                            <ChevronRight size={16} className="shrink-0 text-white/30" />
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                        ) : (
                                            <EmptyResultsFallback title="No groups found" description="TMDB did not return any groups for this episode group." />
                                        )}
                                    </div>
                                </div>
                            ) : (
                                <div className="flex h-full min-h-full flex-col">
                                    <div className="mb-4 shrink-0">
                                        <h3 className="text-sm font-medium text-white/80">Episode groups</h3>
                                        <p className="mt-1 text-xs text-white/40">Browse alternate episode orders and their seasons.</p>
                                    </div>
                                    <div className="min-h-0 flex-1">
                                        {groupsLoading ? (
                                            <LoadingFallback label="episode groups" />
                                        ) : episodeGroups?.length ? (
                                            <div className="space-y-2">
                                                {episodeGroups.map((group) => (
                                                    <button
                                                        key={group.id}
                                                        type="button"
                                                        onClick={() => {
                                                            setSelectedEpisodes({});
                                                            setSelectedGroup(null);
                                                            setSelectedEpisodeGroup(group);
                                                        }}
                                                        className="flex w-full items-center justify-between gap-3 rounded-xl border border-white/8 bg-white/3 p-4 text-left transition hover:border-white/15 hover:bg-white/6"
                                                    >
                                                        <span className="min-w-0">
                                                            <span className="block truncate text-sm font-medium text-white/80">
                                                                {group.name}
                                                            </span>
                                                            <span className="mt-1 block line-clamp-2 text-[11px] leading-relaxed text-white/40">
                                                                {group.description || "No description available for this episode group."}
                                                            </span>
                                                            <span className="mt-2 flex flex-wrap gap-2 text-[10px] text-white/35">
                                                                <span className="rounded-md border border-white/8 bg-white/4 px-1.5 py-1">
                                                                    {group.episode_count} episodes
                                                                </span>
                                                                <span className="rounded-md border border-white/8 bg-white/4 px-1.5 py-1">
                                                                    {group.group_count} groups
                                                                </span>
                                                            </span>
                                                        </span>
                                                        <ChevronRight size={16} className="shrink-0 text-white/30" />
                                                    </button>
                                                ))}
                                            </div>
                                        ) : (
                                            <EmptyResultsFallback title="No episode groups found" description="TMDB did not return any episode groups for this entry." />
                                        )}
                                    </div>
                                </div>
                            )
                        )}

                        {activeTab === "files" && (
                            <>
                                {localFilesLoading ? (
                                    <LoadingFallback label="local video files" />
                                ) : localVideoFiles?.length ? (
                                    <div>
                                        <div className="mb-4 flex items-start gap-3">
                                            <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-white/8 bg-white/4 text-cyan-100/60"><FolderOpen size={15} /></div>
                                            <div className="min-w-0">
                                                <h3 className="text-sm font-medium text-white/80">Video files in folder</h3>
                                                <p className="mt-1 truncate text-[11px] text-white/40">{anime.folder || "Anime folder not assigned"}</p>
                                            </div>
                                        </div>
                                        <div className="space-y-2">
                                            {localVideoFiles.map((file) => {
                                                const checkboxId = `local-video-${file}`;
                                                const titleId = `local-title-${file}`;
                                                const numberId = `local-episode-number-${file}`;
                                                return (
                                                    <div key={file} className={`flex items-start gap-3 rounded-xl border p-3 transition-colors ${selectedLocalFiles[file] ? "border-cyan-100/25 bg-cyan-100/[0.07]" : "border-white/8 bg-white/3"}`}>
                                                        <Checkbox
                                                            id={checkboxId}
                                                            checked={Boolean(selectedLocalFiles[file])}
                                                            onCheckedChange={(checked) => setSelectedLocalFiles((current) => ({ ...current, [file]: checked === true }))}
                                                            className="mt-1"
                                                        />
                                                        <div className="min-w-0 flex-1">
                                                            <label htmlFor={checkboxId} className="mb-2 block cursor-pointer truncate text-xs text-white/65" title={file}>{file}</label>
                                                            <div className="grid grid-cols-[6.5rem_minmax(0,1fr)] gap-2">
                                                                <Field className="min-w-0 gap-1">
                                                                    <FieldLabel htmlFor={numberId}>Episode number</FieldLabel>
                                                                    <Input
                                                                        id={numberId}
                                                                        type="number"
                                                                        min={1}
                                                                        value={localFileNumbers[file] || ""}
                                                                        onChange={(event) => setLocalFileNumbers((current) => ({ ...current, [file]: event.target.value }))}
                                                                        className="h-8 border-white/10 bg-black/15 text-xs text-white/75"
                                                                    />
                                                                </Field>
                                                                <Field className="min-w-0 gap-1">
                                                                    <FieldLabel htmlFor={titleId}>Episode title</FieldLabel>
                                                                    <Input
                                                                        id={titleId}
                                                                        value={localFileTitles[file] || ""}
                                                                        onChange={(event) => setLocalFileTitles((current) => ({ ...current, [file]: event.target.value }))}
                                                                        className="h-8 border-white/10 bg-black/15 text-xs text-white/75"
                                                                    />
                                                                </Field>
                                                            </div>
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>) : (
                                    <EmptyResultsFallback title="No video files found" description="There are no local episode files available to select." />
                                )}
                            </>
                        )}
                    </div>
                </div>
                <DialogFooter className="items-center justify-between border-t border-white/10 px-5 py-3 md:px-6">
                    <p className="text-[11px] text-white/40">
                        {anime.anilistId && anime.episodes ? `${selectedEpisodeCount} of ${anime.episodes} episodes selected` : "No episode count available"}
                    </p>
                    <Button
                        type="button"
                        onClick={handleSaveSelection}
                        disabled={!canSaveSelection || changeAnimeEpisodeSource.isPending}
                        className="h-9 gap-2 rounded-lg bg-cyan-100 px-4 text-xs font-medium text-zinc-950 hover:bg-cyan-50 disabled:bg-white/5 disabled:text-white/25"
                    >
                        Apply
                    </Button>
                </DialogFooter>
            </DialogContent>
            {openTMDBSelection && (
                <TMDBSelectionModal
                    open={openTMDBSelection}
                    onOpenChange={setOpenTMDBSelection}
                    onClose={() => setOpenTMDBSelection(false)}
                    anime={anime}
                    onAnimeSelected={(tmdbId, tmdbTitle, format) => {
                        setTmdbMatch({ tmdbId, tmdbTitle });
                        setFormat(format);
                    }}
                />
            )}
        </Dialog>
    );
}

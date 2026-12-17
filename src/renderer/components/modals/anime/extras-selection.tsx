import { useCallback, useEffect, useState } from "react";
import { ChevronRight, FolderOpen, Layers3, Link2, LoaderCircle, LucideIcon, Search, SearchX, Tv, X } from "lucide-react";
import { Button } from "#components/ui/button";
import { Checkbox } from "#components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "#components/ui/dialog";
import { Field, FieldLabel } from "#components/ui/field";
import { Input } from "#components/ui/input";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "#components/ui/input-group";
import { Anime } from "#types/anime";
import { TMDBEpisode, TMDBSeason } from "../../../../main/types/tmdb";
import { formatDateShort, showToast } from "#utils/common";
import { useGetTvSeasons } from "#hooks/services/tv/useGetTvShowSeasons";
import { useGetTvEpisodes } from "#hooks/services/tv/useGetTvShowEpisodes";
import { useGetLocalEpisodeFiles } from "#hooks/services/anime/useGetLocalEpisodeFiles";
import AnimeSelectionModal from "./anime-selection";
import TMDBSelectionModal from "./tmdb-selection";
import EpisodeRangePanel from "#components/anime/episode-selector";
import { useCreateAnimeEpisodeGroup } from "#hooks/actions/anime/useCreateAnimeEpisodeGroup";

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
    { id: "files", label: "Local files", icon: FolderOpen },
];

const AnimeExtrasSelectionModal = ({ open, onOpenChange, anime }: { open: boolean; onOpenChange: (open: boolean) => void; anime: Anime }) => {
    const [anilistId, setAnilistId] = useState<number | null>(null);
    const [anilistEpisodes, setAnilistEpisodes] = useState<number | null>(null);
    const [sectionTitle, setSectionTitle] = useState<string>("");
    const [tmdbMatch, setTmdbMatch] = useState({ tmdbId: anime.tmdbId, tmdbTitle: anime.tmdbTitle, format: anime.format });

    const { data: seasons, isLoading: seasonsLoading } = useGetTvSeasons(tmdbMatch.format === 'MOVIE' ? 0 : tmdbMatch.tmdbId || 0);
    const { data: localFiles, isLoading: localFilesLoading } = anime.folder ? useGetLocalEpisodeFiles(anime.id, true) : { data: [], isLoading: false };

    const [activeTab, setActiveTab] = useState<string>("seasons");

    const handleTabChange = (tab: string) => {
        setActiveTab(tab);
        setSelectedSeason(null);
        setSelectedEpisodes({});
        setSelectedLocalFiles({});
    };

    const [selectedSeason, setSelectedSeason] = useState<TMDBSeason | null>(null);
    const [selectedEpisodes, setSelectedEpisodes] = useState<Record<string, boolean>>({});

    const { data: seasonEpisodes, isLoading: seasonEpisodesLoading } = useGetTvEpisodes(tmdbMatch.format === 'MOVIE' ? 0 : tmdbMatch.tmdbId || 0, selectedSeason?.season_number || 0);

    const handleToggleEpisode = (episodeKey: string) => {
        setSelectedEpisodes((current) => ({ ...current, [episodeKey]: !current[episodeKey] }));
    };

    const [selectedLocalFiles, setSelectedLocalFiles] = useState<Record<string, boolean>>({});
    const [localFileTitles, setLocalFileTitles] = useState<Record<string, string>>({});
    const [localFileNumbers, setLocalFileNumbers] = useState<Record<string, string>>({});

    useEffect(() => {
        if (!localFiles) return;
        setLocalFileTitles(() =>
            Object.fromEntries(localFiles.map((file) => [file, file.split(".").slice(0, -1).join(".")]))
        );
        setLocalFileNumbers(() =>
            Object.fromEntries(localFiles.map((file, index) => [file, String(index + 1)]))
        );
    }, [localFiles]);

    const selectedEpisodeCount = activeTab === "files"
        ? Object.values(selectedLocalFiles).filter(Boolean).length
        : Object.values(selectedEpisodes).filter(Boolean).length;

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
    }, [])

    const createAnimeEpisodeGroup = useCreateAnimeEpisodeGroup();

    const handleCreateAnimeEpisodeGroup = async () => {
        if (selectedEpisodeCount === 0 || !sectionTitle.trim()) return;

        let data: any = {
            title: sectionTitle,
            anilistId: anilistId,
            anilistEpisodes: anilistEpisodes,
        };

        if (activeTab === "seasons") {
            const episodes = Object.entries(selectedEpisodes)
                .filter(([_, selected]) => selected)
                .map(([key, _]) => key);

            data = {
                ...data,
                type: "season",
                tmdbId: tmdbMatch.tmdbId,
                season: selectedSeason?.season_number,
                episodes,
            }
        } else if (activeTab === "files") {
            const episodes = Object.entries(selectedLocalFiles)
                .filter(([_, selected]) => selected)
                .map(([file, _]) => {
                    const title = localFileTitles[file] || file;
                    const number = localFileNumbers[file] || "";
                    return { file, title, number };
                });

            data = {
                ...data,
                type: "local",
                episodes,
            }
        }

        try {
            const jsonData = JSON.stringify(data);
            const result = await createAnimeEpisodeGroup.mutateAsync({ animeId: anime.id, data: jsonData });
            showToast({
                title: "Episode section created",
                message: result.message,
                type: result.success ? "success" : "error",
            });
            onOpenChange(false);

        } catch (error) {
            showToast({
                title: "Episode section was not created",
                message: error instanceof Error ? error.message : "An unexpected error occurred",
                type: "error",
            });
        }
    }

    const [openTMDBSelection, setOpenTMDBSelection] = useState(false);
    const [openAnimeSelection, setOpenAnimeSelection] = useState(false);

    return (
        <>
            <Dialog open={open} onOpenChange={onOpenChange}>
                <DialogContent className="grid h-[min(94vh,900px)] max-h-[94vh] w-[min(94vw,920px)] max-w-none grid-rows-[auto_auto_auto_minmax(0,1fr)_auto] gap-0 overflow-hidden rounded-2xl border border-white/10 bg-zinc-950/95 p-0 text-white shadow-2xl backdrop-blur-xl sm:max-w-none">
                    <DialogHeader className="border-b border-white/10 px-6 pb-4 pt-5 pr-14">
                        <div className="mb-2 flex items-center gap-2 text-xs font-medium uppercase tracking-[.18em] text-white/45">
                            <Layers3 size={15} /> Anime extras
                        </div>
                        <DialogTitle className="text-xl font-light tracking-tight">Create a new episode section</DialogTitle>
                        <DialogDescription className="mt-1 text-sm text-white/45">
                            Choose episode information for a section in <span className="text-white/75">{anime.title || anime.folder || "Untitled anime"}</span>
                        </DialogDescription>
                    </DialogHeader>

                    <div className="border-b border-white/8 px-5 py-3 md:px-6">
                        <div className="flex items-end gap-2">
                            <Field className="min-w-0 flex-1">
                                <InputGroup className={`h-9 rounded-lg border-white/10 bg-white/4 ${anilistId !== null ? "**:data-[slot=input-group-control]:cursor-not-allowed **:data-[slot=input-group-control]:text-white/50" : ""}`}>
                                    <InputGroupInput
                                        value={sectionTitle}
                                        readOnly={anilistId !== null}
                                        onChange={(event) => setSectionTitle(event.target.value)}
                                        placeholder="Enter a section title..."
                                    />
                                    <InputGroupAddon align="inline-end">
                                        <InputGroupButton
                                            type="button"
                                            size="icon-xs"
                                            title="Clear selected AniList entry"
                                            disabled={anilistId === null}
                                            onClick={() => {
                                                setAnilistId(null);
                                                setSectionTitle("");
                                            }}
                                            className="text-white/45 hover:bg-white/10 hover:text-white disabled:opacity-25"
                                        >
                                            <X size={13} />
                                        </InputGroupButton>
                                    </InputGroupAddon>
                                </InputGroup>
                            </Field>
                            <Button
                                type="button" variant="ghost"
                                onClick={() => setOpenAnimeSelection(true)}
                                className="h-9 shrink-0 gap-2 rounded-lg border border-white/10 bg-white/4 px-3 text-xs text-white/65 hover:bg-white/10 hover:text-white"
                            >
                                <Search size={14} /> Search AniList
                            </Button>
                        </div>
                    </div>

                    <div role="tablist" className="grid shrink-0 grid-cols-2 gap-2 border-b border-white/8 px-5 py-2 md:px-6">
                        {sourceTabs.map(({ id, label, icon: Icon }) => (
                            <Button
                                key={id}
                                type="button" variant="ghost"
                                onClick={() => handleTabChange(id)}
                                disabled={id === 'files' && !anime.folder}
                                className={`h-10 gap-2 rounded-lg border px-2 text-[11px] sm:text-xs ${activeTab === id ? "border-cyan-100/20 bg-cyan-100/8 text-cyan-50" : "border-white/8 bg-white/3 text-white/45 hover:bg-white/8 hover:text-white/75"}`}
                            >
                                <Icon size={14} /> <span className="truncate">{label}</span>
                            </Button>
                        ))}
                    </div>

                    <div className="soft-scrollbar min-h-0 overflow-y-auto p-4 md:p-5">
                        {activeTab === "seasons" && (
                            !tmdbMatch.tmdbId ? (
                                <TMDBFallback onChoose={() => setOpenTMDBSelection(true)} />
                            ) : selectedSeason ? (
                                <>
                                    {seasonEpisodesLoading ? (
                                        <LoadingFallback label="episodes" />
                                    ) : seasonEpisodes?.length ? (
                                        <EpisodeRangePanel
                                            seasonName={selectedSeason.name}
                                            episodes={seasonEpisodes}
                                            onBack={() => { setSelectedSeason(null); }}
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
                                    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                                        <div className="shrink-0">
                                            <h3 className="text-sm font-medium text-white/80">Official seasons</h3>
                                            <p className="mt-1 text-xs text-white/40">Select a season to select its episodes.</p>
                                        </div>
                                        <Button type="button" variant="ghost" size="sm" onClick={() => setOpenTMDBSelection(true)} className="h-8 gap-1.5 rounded-lg border border-white/10 bg-white/4 px-2.5 text-[11px] text-white/60 hover:bg-white/10 hover:text-white">
                                            <Search size={13} />Change TMDB entry
                                        </Button>
                                    </div>
                                    <div className="min-h-0 flex-1">
                                        {seasonsLoading && tmdbMatch.format !== "MOVIE" ? (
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

                        {activeTab === "files" && (
                            <>
                                {anime.folder && localFilesLoading ? (
                                    <LoadingFallback label="local video files" />
                                ) : localFiles?.length ? (
                                    <div>
                                        <div className="mb-4 shrink-0">
                                            <h3 className="text-sm font-medium text-white/80">Video files in folder</h3>
                                            <p className="mt-1 truncate text-[11px] text-white/40">{anime.folder || "Anime folder not assigned"}</p>
                                        </div>
                                        <div className="space-y-2">
                                            {localFiles.map((file) => {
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
                                    </div>
                                ) : (
                                    <EmptyResultsFallback title="No video files found" description="There are no local episode files available to select." />
                                )}
                            </>
                        )}
                    </div>
                    <DialogFooter className="items-center justify-between border-t border-white/10 px-5 py-3 md:px-6">
                        <p className="text-[11px] text-white/40">
                            {selectedEpisodeCount} {selectedEpisodeCount === 1 ? "item" : "items"} selected
                        </p>
                        <Button
                            type="button"
                            disabled={selectedEpisodeCount === 0 || !sectionTitle.trim()}
                            onClick={handleCreateAnimeEpisodeGroup}
                            className="h-9 gap-2 rounded-lg bg-cyan-100 px-4 text-xs font-medium text-zinc-950 hover:bg-cyan-50 disabled:bg-white/5 disabled:text-white/25"
                        >
                            Create
                        </Button>
                    </DialogFooter>
                </DialogContent>
                {openAnimeSelection && (
                    <AnimeSelectionModal
                        open={openAnimeSelection}
                        onOpenChange={setOpenAnimeSelection}
                        anime={anime}
                        onClose={() => setOpenAnimeSelection(false)}
                        onSelect={({ anilistId: selectedId, title, episodes }) => {
                            setAnilistId(selectedId);
                            setSectionTitle(title);
                            setAnilistEpisodes(episodes);
                        }}
                    />
                )}
                {openTMDBSelection && (
                    <TMDBSelectionModal
                        open={openTMDBSelection}
                        onOpenChange={setOpenTMDBSelection}
                        onClose={() => setOpenTMDBSelection(false)}
                        anime={anime}
                        selectionOnly
                        mediaTypeFilter="tv"
                        onAnimeSelected={(tmdbId, tmdbTitle, format) => {
                            setTmdbMatch({ tmdbId, tmdbTitle, format });
                            setSelectedSeason(null);
                            setSelectedEpisodes({});
                        }}
                    />
                )}
            </Dialog>
        </>
    );
};

export default AnimeExtrasSelectionModal;

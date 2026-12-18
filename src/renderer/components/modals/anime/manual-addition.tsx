import PosterFallback from "#components/fallbacks/poster-fallback";
import { Button } from "#components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "#components/ui/dialog";
import { Field, FieldLabel } from "#components/ui/field";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "#components/ui/input-group";
import useDebounce from "#hooks/common/useDebounce";
import { CalendarDays, Clapperboard, FolderOpen, Play, Search } from "lucide-react";
import { useState } from "react";
import DOMPurify from "dompurify";
import { showToast } from "#utils/common";
import ConfirmationAlert from "../confirmation-alert";
import { useAskAlert } from "#hooks/common/useAskAlert";
import { useSearchAnime } from "#hooks/services/anime/useSearchAnime";
import { useGetTrendingAnime } from "#hooks/services/anime/useGetTrendingAnime";
import { ANIME_FORMATS_LABELS } from "#utils/constants";
import { useAddAnimeManually } from "#hooks/actions/anime/useAddAnimeManually";

const ManualAnimeAdditionModal = ({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) => {
    const [query, setQuery] = useState("");
    const debouncedQuery = useDebounce(query, 500);

    const { data: trending, isLoading: isLoadingTrending } = useGetTrendingAnime();
    const { data: results, isLoading: isLoadingResults } = useSearchAnime(debouncedQuery);

    const animeList = debouncedQuery.trim() ? results : trending;

    const [folder, setFolder] = useState("");

    const handleBrowseFolder = async () => {
        const selectedFolder = await window.electron.selectDirectory("anime");
        if (!selectedFolder) {
            showToast({
                title: "No folder selected",
                message: "No folder was selected or the folder selection was invalid.",
                type: "error"
            });
        } else {
            setFolder(selectedFolder);
        }
    }

    const { mutateAsync: addAnime, isPending: isAddingAnime } = useAddAnimeManually();
    const [selectedAnimeId, setSelectedAnimeId] = useState<number | null>(null);

    const handleAddAnime = async (animeId: number) => {
        const confirmAnswer = await confirmAsk()
        if (confirmAnswer !== 'confirm') return;
        setSelectedAnimeId(animeId);
        try {
            const result = await addAnime({ anilistId: animeId, folderPath: folder });
            showToast({
                title: "Action successful",
                message: result.message,
                type: "success",
            });

            onOpenChange(false);
        } catch (error) {
            showToast({
                title: "Action failed",
                message: error instanceof Error ? error.message : "An unexpected error occurred",
                type: "error",
            });
        }
    }

    const { ask: confirmAsk, alertProps: confirmAlertProps } = useAskAlert("confirm");

    return (
        <>
            <Dialog open={open} onOpenChange={onOpenChange}>
                <DialogContent className="w-[min(92vw,640px)] gap-0 overflow-hidden rounded-2xl border border-white/10 bg-zinc-950/95 p-0 text-white shadow-2xl backdrop-blur-xl">
                    <DialogHeader className="border-b border-white/10 px-6 pb-5 pt-6">
                        <div className="mb-3 flex items-center gap-2 text-xs font-medium uppercase tracking-[0.18em] text-white/45">
                            <Clapperboard size={15} /> Add anime
                        </div>
                        <DialogTitle className="text-xl font-light tracking-tight">
                            Find an anime
                        </DialogTitle>
                        <DialogDescription className="mt-1.5 text-sm text-white/50">
                            Search for the title, and select its folder if available.
                        </DialogDescription>
                        <InputGroup className="mt-4 h-11 rounded-xl border border-white/10 bg-white/4 px-2 text-sm text-white/60">
                            <InputGroupInput value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search anime titles..." />
                            <InputGroupAddon>
                                <Search size={16} />
                            </InputGroupAddon>
                            <InputGroupAddon align="inline-end">
                                <span className="rounded-md border border-white/10 px-1.5 py-0.5 text-[10px] tracking-wide text-white/30">
                                    Anilist
                                </span>
                            </InputGroupAddon>
                        </InputGroup>
                        <Field className="mt-3">
                            <FieldLabel>
                                Anime folder
                            </FieldLabel>
                            <InputGroup className="h-10 rounded-xl border border-white/10 bg-white/4 px-2 text-sm text-white/60">
                                <InputGroupAddon>
                                    <FolderOpen size={15} />
                                </InputGroupAddon>
                                <InputGroupInput
                                    value={folder}
                                    onChange={(event) => setFolder(event.target.value)}
                                    placeholder="Path to the anime folder"
                                />
                                <InputGroupButton
                                    variant="ghost" size="xs"
                                    onClick={handleBrowseFolder}
                                    className="cursor-pointer mr-0.5 h-7 rounded-lg px-2 text-[11px] text-white/50 hover:bg-white/10 hover:text-white"
                                >
                                    Browse
                                </InputGroupButton>
                            </InputGroup>
                        </Field>
                    </DialogHeader>
                    <div className="soft-scrollbar max-h-[min(48vh,360px)] space-y-2 overflow-y-auto p-4">
                        {isLoadingResults || isLoadingTrending
                            ? (
                                Array.from({ length: 4 }, (_, i) => (
                                    <div key={i} className="flex animate-pulse items-center gap-4 rounded-xl border border-white/[0.07] bg-white/2.5 p-3">
                                        <div className="aspect-2/3 w-15 rounded-lg bg-white/[0.07]" />
                                        <div className="flex-1 space-y-2"><div className="h-3 w-3/4 rounded bg-white/10" />
                                            <div className="h-2.5 w-1/2 rounded bg-white/[0.07]" /><div className="h-2.5 rounded bg-white/6" />
                                        </div>
                                        <div className="h-8 w-16 rounded-lg bg-white/[0.07]" />
                                    </div>
                                ))
                            ) : (
                                animeList?.map((anime) => {
                                    const title = anime.title?.romaji || anime.title?.english || "Unknown Title";
                                    return (
                                        <article key={anime.id} className="flex items-center gap-4 rounded-xl border border-white/[0.07] bg-white/2.5 p-3">
                                            <div className="aspect-2/3 w-15 shrink-0 overflow-hidden rounded-lg bg-white/5">
                                                {anime.coverImage?.extraLarge
                                                    ? <img src={anime.coverImage.extraLarge} className="h-full w-full object-cover" />
                                                    : <PosterFallback type="anime" />
                                                }
                                            </div>
                                            <div className="min-w-0 flex-1">
                                                <div className="truncate text-sm font-medium text-white/85 transition group-hover:text-white">{title}</div>
                                                <div className="mt-1.5 flex items-center gap-1.5 text-xs text-white/40">
                                                    <CalendarDays size={13} />
                                                    {anime.season} {anime.seasonYear}
                                                    <span className="px-0.5">·</span>
                                                    <Play size={13} />
                                                    <span className="min-w-0 truncate">{anime.format ? ANIME_FORMATS_LABELS[anime.format] : "Unknown"}</span>
                                                </div>
                                                <div className="mt-2 line-clamp-2 overflow-hidden text-xs text-white/35">
                                                    <div dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(anime.description || "No description available for this title.") }} />
                                                </div>
                                            </div>
                                            <Button
                                                variant="ghost" size="sm"
                                                onClick={() => handleAddAnime(anime.id)}
                                                disabled={isAddingAnime}
                                                className="cursor-pointer rounded-lg border border-white/10 px-3 text-xs text-white/55 hover:bg-white/10 hover:text-white"
                                            >
                                                {isAddingAnime && anime.id === selectedAnimeId ? "Adding..." : "Add"}
                                            </Button>
                                        </article>
                                    )
                                })
                            )
                        }
                        {debouncedQuery.trim() && !isLoadingResults && !animeList?.length &&
                            <div className="py-8 text-center text-xs text-white/35">
                                No results found for <span className="font-medium text-white/55">"{debouncedQuery}"</span>
                            </div>
                        }
                    </div>
                    <DialogFooter className="border-t border-white/10 px-6 py-3 text-[11px] text-white/35">
                        Select a result after entering its folder path
                    </DialogFooter>
                </DialogContent>
            </Dialog>
            {confirmAlertProps.open && (
                <ConfirmationAlert
                    open={confirmAlertProps.open}
                    onOpenChange={confirmAlertProps.onOpenChange}
                    title="Add anime without a folder?"
                    description="This anime will be added without a folder, which means it won't be playable. Are you sure you want to continue?"
                    actionLabel="Add anime"
                    onAction={confirmAlertProps.onAction}
                />
            )}
        </>
    );
}

export default ManualAnimeAdditionModal;

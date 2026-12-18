import { Game } from "#types/game";
import { useEffect, useMemo, useRef, useState } from "react";
import { SteamGridImage } from "../../../../main/types/steamgrid"
import { getLanguageName, showToast } from "#utils/common";
import { useGetGameImages } from "#hooks/services/games/useGetGameImages";
import { useChangeGameImage } from "#hooks/actions/games/useChangeGameImage";
import { useSelectLocalGameImage } from "#hooks/actions/games/useSelectLocalGameImage";
import { Dialog, DialogContent, DialogFooter, DialogHeader } from "#components/ui/dialog";
import { Check, Image, Languages, Link2 } from "lucide-react";
import { Button } from "#components/ui/button";
import SteamgridSelectionModal from "./steamgrid-selection";

const GamePosterSelectionModal = ({ open, game, onOpenChange, onClose }: { open: boolean; game: Game; onOpenChange: (open: boolean) => void; onClose: () => void }) => {
    const [steamGridId, setSteamGridId] = useState(game.steamGridId);

    const { data, isLoading } = useGetGameImages("grids", game.steamId || undefined, steamGridId || undefined);

    const { posterGroups, previewGroup, previewPoster } = useMemo(() => {
        const posters = (data ?? []) as SteamGridImage[];

        const postersByLanguage = posters.reduce((acc, poster) => {
            const language = poster.language || "nt";

            if (!acc[language]) acc[language] = [];
            acc[language].push(poster);

            return acc;
        }, {} as Record<string, SteamGridImage[]>);

        const originalPoster = game.originalPoster ? JSON.parse(game.originalPoster) as { url?: string; width?: number; height?: number; } : null;

        const originalGroups = originalPoster?.url ? [{
            language: "Original",
            code: "og",
            posters: [{
                width: originalPoster?.width || 0,
                height: originalPoster?.height || 0,
                mime: "image/jpg",
                language: "og",
                url: originalPoster.url,
            }]
        }] : [];

        const languageGroups = Object.entries(postersByLanguage).map(([language, posters]) => ({
            language: getLanguageName(language),
            code: language.toUpperCase(),
            posters,
        }));

        const groups = [...originalGroups, ...languageGroups];
        groups.sort((a, b) => {
            if (a.code === "og") return -1;
            if (b.code === "og") return 1;
            return (a.language ?? "").localeCompare(b.language ?? "");
        });

        const previewGroup = groups[0];

        return {
            posterGroups: groups,
            previewGroup,
            previewPoster: previewGroup?.posters[0],
        };
    }, [data, game.originalPoster]);

    const [selectedPoster, setSelectedPoster] = useState<SteamGridImage | null>(null);
    const [selectedLanguage, setSelectedLanguage] = useState<string | null>(null);
    const localImageInputRef = useRef<HTMLInputElement>(null);
    const isLocalPoster = game.posterFilename?.startsWith(`${game.id}-poster-`) ?? false;

    useEffect(() => {
        if (game.posterFilename) {
            const currentPoster = posterGroups.flatMap(group => group.posters).find((poster) => poster.url.split('/').pop() === game.posterFilename);
            setSelectedPoster(currentPoster ?? null);
            setSelectedLanguage(currentPoster?.language || null);
        } else {
            setSelectedPoster(previewPoster);
            setSelectedLanguage(previewGroup?.code || null);
        }
    }, [posterGroups, previewPoster, previewGroup, game.posterFilename]);

    const handleSelectPoster = (poster: SteamGridImage, language: string | null) => {
        setSelectedPoster(poster);
        setSelectedLanguage(language);
    };

    const changePoster = useChangeGameImage();

    const handleChangePoster = async () => {
        if (!selectedPoster) return
        try {
            const result = await changePoster.mutateAsync({ gameId: game.id, imagePath: selectedPoster.url, type: "poster" });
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
    }

    const selectLocalGameImage = useSelectLocalGameImage();

    const handleSelectLocalFile = async (file: File) => {
        try {
            const result = await selectLocalGameImage.mutateAsync({ gameId: game.id, image: file, type: "poster" });
            showToast({
                title: "Local image selected",
                message: result.message,
                type: result.success ? "success" : "error",
            });
            onClose();

        } catch (error) {
            showToast({
                title: "Local image not selected",
                message: error instanceof Error ? error.message : "An unexpected error occurred",
                type: "error",
            });
        }
    };

    const [openSteamGridSelection, setOpenSteamGridSelection] = useState(false);

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent
                className="h-[min(98vh,760px)] max-h-[98vh] w-[min(96vw,1100px)] max-w-none grid-rows-[auto_minmax(0,1fr)_auto] gap-0 overflow-hidden rounded-2xl border border-white/10 bg-zinc-950/95 p-0 text-white shadow-2xl backdrop-blur-xl sm:max-w-none"
            >
                <DialogHeader className="border-b border-white/10 px-6 pb-5 pt-6">
                    <div className="mb-4 flex items-center gap-2 text-xs font-medium uppercase tracking-[0.18em] text-white/45">
                        <Image size={15} /> Poster artwork
                    </div>
                    <div className="flex flex-wrap items-end justify-between gap-3 pr-8">
                        <div>
                            <h2 className="text-xl font-light tracking-tight">Choose a poster</h2>
                            <p className="mt-1.5 text-sm text-white/50">
                                Browse artwork for <span className="text-white/80">{game.title}</span>
                            </p>
                            <Button
                                variant="ghost"
                                size="xs"
                                onClick={() => setOpenSteamGridSelection(true)}
                                className="h-auto rounded-sm px-1 py-0 text-xs text-cyan-100/65 hover:bg-white/5 hover:text-cyan-100"
                            >
                                Choose another SteamGrid entry
                            </Button>
                        </div>
                    </div>
                </DialogHeader>
                <div className="grid min-h-0 grid-rows-[minmax(0,1fr)_auto] overflow-hidden md:grid-cols-[minmax(0,1fr)_240px] md:grid-rows-1">
                    <div className="soft-scrollbar min-h-0 space-y-6 overflow-y-auto p-5 md:p-6">
                        {isLoading ? (
                            <section className="animate-pulse">
                                <div className="mb-3 h-4 w-28 rounded bg-white/8" />
                                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                                    {Array.from({ length: 12 }, (_, index) => (
                                        <div key={`poster-skeleton-${index}`} className="rounded-xl border border-white/[0.07] bg-white/2.5 p-1">
                                            <div className="aspect-2/3 rounded-lg bg-white/[0.07]" />
                                        </div>
                                    ))}
                                </div>
                            </section>
                        ) : !game.steamId && !steamGridId ? (
                            <div className="flex min-h-full flex-col items-center justify-center px-6 py-12 text-center">
                                <div className="mb-4 flex size-11 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-white/45">
                                    <Link2 size={19} />
                                </div>
                                <h3 className="text-sm font-medium text-white/80">SteamGrid ID has not been assigned or does not exist</h3>
                                <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-white/45">
                                    Search for a SteamGrid entry to browse and select poster artwork for this anime.
                                </p>
                                <Button

                                    variant="ghost"
                                    size="sm"
                                    onClick={() => setOpenSteamGridSelection(true)}
                                    className="mt-4 rounded-lg border border-white/10 bg-white/5 text-white/70 hover:bg-white/10 hover:text-white"
                                >
                                    Assign SteamGrid ID
                                </Button>
                            </div>
                        ) : posterGroups.map((group, groupIndex) => (
                            <section key={group.code}>
                                <div className="mb-3 flex items-center justify-between">
                                    <div className="flex items-center gap-2.5">
                                        <div className="flex size-8 items-center justify-center rounded-lg border border-white/8 bg-white/5 text-white/50">
                                            {groupIndex === 0 ? (
                                                <Image size={15} />
                                            ) : (
                                                <Languages size={15} />
                                            )}
                                        </div>
                                        <div>
                                            <h3 id={`poster-language-${group.code}`} className="text-sm font-medium text-white/80">{group.language}</h3>
                                            <p className="mt-0.5 text-[10px] uppercase tracking-[0.16em] text-white/35">{group.code} · {group.posters.length} posters</p>
                                        </div>
                                    </div>
                                    {groupIndex === 0 && <span className="rounded-full border border-cyan-200/15 bg-cyan-200/8 px-2 py-1 text-[10px] text-cyan-100/65">Original</span>}
                                </div>
                                <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
                                    {group.posters.map((poster, index) => {
                                        const selected = selectedPoster?.url === poster.url;
                                        return (
                                            <div
                                                key={`${group.code}-${index}`}
                                                className={`cursor-pointer group relative overflow-hidden rounded-xl border p-1 text-left transition duration-300 hover:-translate-y-0.5 ${selected ? "border-cyan-200/60 bg-cyan-200/10 ring-2 ring-cyan-200/15" : "border-white/8 bg-white/3 hover:border-white/20 hover:bg-white/6"}`}
                                                onClick={() => handleSelectPoster(poster, group.code)}
                                            >
                                                <div className="relative aspect-2/3 overflow-hidden rounded-lg bg-linear-to-br">
                                                    <img
                                                        src={poster.url}
                                                        className="h-full w-full object-cover"
                                                    />
                                                    <span className="absolute inset-x-2 bottom-2 truncate text-center text-[9px] font-medium uppercase tracking-[0.14em] text-white/80">Artwork {group.code} {String(index + 1).padStart(2, "0")}</span>
                                                </div>
                                                {selected &&
                                                    <span className="absolute right-2 top-2 flex size-5 items-center justify-center rounded-full border border-cyan-100/30 bg-cyan-200 text-zinc-950">
                                                        <Check size={12} strokeWidth={2.5} />
                                                    </span>
                                                }
                                            </div>
                                        )
                                    })}
                                </div>
                            </section>
                        ))}
                    </div>
                    <aside className="flex h-full flex-col items-stretch justify-between border-l border-t-0 border-white/10 bg-white/2 p-5">
                        <div className="flex items-center justify-between ">
                            <div className="flex items-center gap-2 text-xs font-medium text-white/65">
                                <Image size={14} className="text-cyan-100/65" />Poster selected
                            </div>
                            <span className="rounded-md border border-white/8 bg-white/4 px-1.5 py-0.5 text-[10px] text-white/35">2:3</span>
                        </div>
                        <div className="w-full aspect-2/3 rounded-2xl border border-cyan-200/20 bg-cyan-200/4 p-1.5 shadow-xl shadow-black/30 flex justify-center items-center">
                            <div className="relative h-full w-full overflow-hidden rounded-xl">
                                {isLoading && (
                                    <div className="absolute inset-0 animate-pulse bg-linear-to-br from-white/8 via-white/3 to-white/8" />
                                )}
                                {selectedPoster && (
                                    <img
                                        src={selectedPoster.url}
                                        className="absolute inset-0 h-full w-full object-cover"
                                        onError={(event) => { event.currentTarget.style.display = "none"; }}
                                    />
                                )}
                                {!selectedPoster && game.poster && (
                                    <img
                                        src={game.poster}
                                        className="absolute inset-0 h-full w-full object-cover"
                                        onError={(event) => { event.currentTarget.style.display = "none"; }}
                                    />
                                )}
                            </div>
                        </div>
                        <div className="rounded-xl border border-white/8 bg-black/20 p-3">
                            <div className="text-[10px] font-medium uppercase tracking-[0.16em] text-white/35">Poster information</div>
                            <div className="mt-2 flex flex-nowrap items-center gap-2 whitespace-nowrap text-[10px] text-white/70">
                                <span className="rounded border border-white/10 px-1.5 py-0.5 text-[9px] text-white/45">
                                    {isLocalPoster && !selectedPoster ? "N/A" : (selectedLanguage?.toUpperCase() || "N/A")}
                                </span>
                                <span>{selectedPoster ? `Dimensions: ${selectedPoster.width} × ${selectedPoster.height} px` : "Dimensions unavailable"}</span>
                            </div>
                        </div>
                    </aside>
                </div>
                <DialogFooter className="flex items-center justify-between gap-4 border-t border-white/10 px-6 py-3">
                    <div className="flex items-center gap-2 text-[11px] text-white/35">
                        <span className="size-1.5 rounded-full bg-cyan-200/70" />
                        Posters are grouped by language
                    </div>
                    <div className="flex gap-2">
                        <input
                            ref={localImageInputRef}
                            type="file"
                            accept="image/jpeg,image/png,image/webp,image/avif"
                            className="hidden"
                            onChange={async (event) => {
                                const file = event.target.files?.[0];
                                if (file) handleSelectLocalFile(file);

                            }} />
                        <Button
                            variant="ghost" size="xs"
                            onClick={() => localImageInputRef.current?.click()}
                            className="rounded-lg border border-white/10 text-white/50 hover:border-white/20 hover:bg-white/10 hover:text-white"
                        >
                            Choose local image
                        </Button>
                        <Button
                            variant="ghost" size="xs"
                            onClick={handleChangePoster}
                            disabled={changePoster.isPending}
                            className="rounded-lg border border-white/10 text-white/50 hover:border-white/20 hover:bg-white/10 hover:text-white"
                        >
                            Select Poster
                        </Button>
                    </div>
                </DialogFooter>
            </DialogContent>
            {openSteamGridSelection && (
                <SteamgridSelectionModal
                    open={openSteamGridSelection}
                    onOpenChange={setOpenSteamGridSelection}
                    onClose={() => setOpenSteamGridSelection(false)}
                    game={game}
                    onGameSelected={(steamGridId) => {
                        setSteamGridId(steamGridId);
                    }}
                />
            )}
        </Dialog>
    )
}

export default GamePosterSelectionModal

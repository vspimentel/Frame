import { Dialog, DialogContent, DialogFooter, DialogHeader } from "#components/ui/dialog";
import { Button } from "#components/ui/button";
import { Check, Image, PanelsTopLeft } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { showToast } from "#utils/common";
import { FormattedTMDBImage } from "../../../../main/types/tmdb";
import { useGetAnimeImages } from "#hooks/services/anime/useGetAnimeImages";
import { Anime } from "#types/anime";
import { useChangeAnimeImage } from "#hooks/actions/anime/useChangeAnimeImage";
import { useSelectLocalAnimeImage } from "#hooks/actions/anime/useSelectLocalAnimeImage";
import TMDBSelectionModal from "./tmdb-selection";

const AnimeBackgroundSelectionModal = ({ open, onOpenChange, anime, onClose }: { open: boolean; onOpenChange: (open: boolean) => void; anime: Anime; onClose: () => void }) => {
    const [tmdbMatch, setTmdbMatch] = useState({ tmdbId: anime.tmdbId, tmdbTitle: anime.tmdbTitle });
    const [format, setFormat] = useState(anime.format);

    const { data, isLoading, error } = useGetAnimeImages(anime.tmdbId, anime.format, "backdrop");

    const backgrounds = useMemo(() => {
        const original = anime.originalBackdrop ? JSON.parse(anime.originalBackdrop) as { url?: string; width?: number; height?: number; } : null;
        const formattedOriginal = original?.url ? {
            file: original.url || "",
            language: "og",
            width: original.width || 0,
            height: original.height || 0,
            type: "backdrop",
        } as FormattedTMDBImage : null;
        return [formattedOriginal, ...(data ?? [])].filter(Boolean) as FormattedTMDBImage[];
    }, [anime.originalBackdrop, data]);

    const [selectedBackground, setSelectedBackground] = useState<FormattedTMDBImage | null>(null);

    useEffect(() => {
        if (anime.backdropFilename) {
            const currentBackground = backgrounds.find((bg) => bg.file === anime.backdropFilename);
            setSelectedBackground(currentBackground ?? null);
        } else {
            setSelectedBackground(backgrounds.length > 0 ? backgrounds[0] : null);
        }
    }, [backgrounds, anime.backdropFilename]);

    const changeBackground = useChangeAnimeImage();

    const handleChangeBackground = async () => {
        if (!selectedBackground) return
        try {
            const result = await changeBackground.mutateAsync({ animeId: anime.id, imagePath: selectedBackground.file, type: "backdrop" });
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

    const localImageInputRef = useRef<HTMLInputElement>(null);
    const selectLocalAnimeImage = useSelectLocalAnimeImage();

    const handleSelectLocalFile = async (file: File) => {
        try {
            const result = await selectLocalAnimeImage.mutateAsync({ animeId: anime.id, image: file, type: "backdrop" });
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

    const [openTMDBSelection, setOpenTMDBSelection] = useState(false);

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="grid h-[min(94vh,760px)] max-h-[94vh] w-[min(96vw,1100px)] max-w-none grid-rows-[auto_minmax(0,1fr)_auto] gap-0 overflow-hidden rounded-2xl border border-white/10 bg-zinc-950/95 p-0 text-white shadow-2xl backdrop-blur-xl sm:max-w-none">
                <DialogHeader className="border-b border-white/10 px-6 pb-5 pt-6">
                    <div className="mb-4 flex items-center gap-2 text-xs font-medium uppercase tracking-[0.18em] text-white/45">
                        <PanelsTopLeft size={15} /> Background artwork
                    </div>
                    <div className="flex flex-wrap items-end justify-between gap-3 pr-8">
                        <div>
                            <h2 className="text-xl font-light tracking-tight">Choose a poster</h2>
                            <p className="mt-1.5 text-sm text-white/50">
                                Browse artwork for <span className="text-white/80">{anime.title}</span>
                            </p>
                            {tmdbMatch.tmdbId && (
                                <p className="mt-1 text-xs text-white/40">
                                    TMDB images for{" "}
                                    <span className="text-white/70 pr-1">{tmdbMatch.tmdbTitle}</span>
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
                        </div>
                    </div>
                </DialogHeader>
                <div className="grid min-h-0 grid-rows-[minmax(0,1fr)_auto] overflow-hidden md:grid-cols-[minmax(0,1fr)_300px] md:grid-rows-1">
                    <div className="soft-scrollbar min-h-0 overflow-y-auto p-5 md:p-6">
                        {isLoading ? (
                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                {Array.from({ length: 6 }, (_, i) => (
                                    <div key={i} className="aspect-video animate-pulse rounded-xl border border-white/6 bg-white/5" />
                                ))}
                            </div>
                        ) : error ? (
                            <div className="rounded-xl border border-rose-300/10 bg-rose-300/5 p-5 text-sm text-rose-100/60">
                                Background images could not be loaded.
                            </div>
                        ) : backgrounds.length === 0 ? (
                            <div className="flex min-h-48 flex-col items-center justify-center rounded-xl border border-dashed border-white/10 bg-white/2 text-center">
                                <Image size={22} className="mb-3 text-white/30" />
                                <p className="text-sm text-white/55">
                                    No backgrounds available
                                </p>
                                <p className="mt-1 text-xs text-white/30">
                                    TMDB has no backdrop images for this movie.
                                </p>
                            </div>
                        ) : (
                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                {backgrounds.map((background, index) => {
                                    const selected = selectedBackground?.file === background.file;
                                    return (
                                        <button
                                            key={background.file}
                                            type="button"
                                            onClick={() => setSelectedBackground(background)}
                                            className={`cursor-pointer group relative overflow-hidden rounded-xl border p-1 text-left transition hover:brightness-110 ${selected ? "border-cyan-200/60 bg-cyan-200/10 ring-2 ring-cyan-200/15" : "border-white/8 bg-white/3 hover:border-white/20 hover:bg-white/10"}`}
                                        >
                                            <div className="relative aspect-video overflow-hidden rounded-lg bg-black/30">
                                                <img
                                                    src={background.language === "og"
                                                        ? background.file
                                                        : `https://image.tmdb.org/t/p/original${background.file}`
                                                    }
                                                    className="h-full w-full object-cover"
                                                />

                                                <div className="absolute inset-0 bg-linear-to-t from-black/55 to-transparent" />
                                                <span className="absolute bottom-2 left-3 text-[10px] font-medium text-white/75 uppercase">
                                                    Backdrop {String(index + 1).padStart(2, "0")}
                                                </span>
                                            </div>
                                            {selected &&
                                                <span className="absolute right-2 top-2 flex size-5 items-center justify-center rounded-full border border-cyan-100/30 bg-cyan-200 text-zinc-950">
                                                    <Check size={12} strokeWidth={2.5} />
                                                </span>
                                            }
                                            {background.language === "og" &&
                                                <span className="absolute bottom-2 right-3 text-[10px] font-medium text-white/75 uppercase bg-black/30 px-1 py-0.5 rounded">
                                                    Original
                                                </span>
                                            }
                                        </button>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                    <aside className="flex h-full flex-col items-stretch justify-between border-l border-t-0 border-white/10 bg-white/2 p-5">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2 text-xs font-medium text-white/65">
                                <Image size={14} className="text-cyan-100/65" />Background selected
                            </div>
                            <span className="rounded-md border border-white/8 bg-white/4 px-1.5 py-0.5 text-[10px] text-white/35">16:9</span>
                        </div>

                        <div className="flex w-full items-center justify-center rounded-2xl border border-cyan-200/20 bg-cyan-200/4 p-1.5 shadow-xl shadow-black/30">
                            <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-black/25">
                                {isLoading && (
                                    <div className="absolute inset-0 bg-linear-to-t from-black/65 via-transparent to-black/10" />
                                )}
                                {selectedBackground && (
                                    <img
                                        src={selectedBackground.language === "og" ? selectedBackground.file : `https://image.tmdb.org/t/p/original${selectedBackground.file}`}
                                        className="absolute inset-0 h-full w-full object-cover"
                                        onError={(event) => { event.currentTarget.style.display = "none"; }}
                                    />
                                )}
                                {!selectedBackground && anime.backdrop && (
                                    <img
                                        src={anime.backdrop}
                                        className="absolute inset-0 h-full w-full object-cover"
                                        onError={(event) => { event.currentTarget.style.display = "none"; }}
                                    />
                                )}
                            </div>
                        </div>
                        <div className="rounded-xl border border-white/8 bg-black/20 p-3">
                            <div className="text-[10px] font-medium uppercase tracking-[0.16em] text-white/35">Background information</div>
                            <div className="mt-2 flex items-center gap-2 whitespace-nowrap text-[10px] text-white/70">
                                <span className="rounded border border-white/10 px-1.5 py-0.5 text-[9px] text-white/45">
                                    {selectedBackground ? `#${backgrounds.findIndex((image) => image.file === selectedBackground.file) + 1}` : "#0"}
                                </span>
                                <span>
                                    {selectedBackground ? `Dimensions: ${selectedBackground.width} × ${selectedBackground.height} px` : "Dimensions unavailable"}
                                </span>
                            </div>
                        </div>
                    </aside>
                </div>
                <DialogFooter className="flex items-center justify-between gap-4 border-t border-white/10 px-6 py-3">
                    <div className="flex items-center gap-2 text-[11px] text-white/35">
                        <span className="size-1.5 rounded-full bg-cyan-200/70" />
                        Wide images for the movie hero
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
                            }}
                        />
                        <Button
                            type="button" variant="ghost" size="xs"
                            onClick={() => localImageInputRef.current?.click()}
                            className="rounded-lg border border-white/10 text-white/50 hover:border-white/20 hover:bg-white/10 hover:text-white"
                        >
                            Choose local image
                        </Button>
                        <Button
                            type="button" variant="ghost" size="xs"
                            disabled={changeBackground.isPending}
                            onClick={handleChangeBackground}
                            className="rounded-lg border border-white/10 text-white/55 hover:border-white/20 hover:bg-white/10 hover:text-white"
                        >
                            Select background
                        </Button>
                    </div>
                </DialogFooter>
            </DialogContent>
            {openTMDBSelection && (
                <TMDBSelectionModal
                    open={openTMDBSelection}
                    onOpenChange={setOpenTMDBSelection}
                    onClose={() => setOpenTMDBSelection(false)}
                    anime={anime}
                    onAnimeSelected={(tmdbId, tmdbTitle, format) => {
                        setTmdbMatch({ tmdbId, tmdbTitle })
                        setFormat(format)
                    }}
                />
            )}
        </Dialog>
    );
};

export default AnimeBackgroundSelectionModal;

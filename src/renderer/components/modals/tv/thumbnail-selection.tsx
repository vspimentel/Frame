import { useRef, useState } from "react";
import { Camera, FastForward, LoaderCircle, Rewind } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "#components/ui/dialog";
import { Button } from "#components/ui/button";
import useDebounce from "#hooks/common/useDebounce";
import { formatMinutes, formatSeconds, showToast } from "#utils/common";
import SliderInput from "#components/ui/slider-input";
import { Episode, MediaListed } from "#types/common";
import { useGetFramePreview } from "#hooks/services/tv/useGetFramePreview";
import { useSaveThumbnail } from "#hooks/actions/tv/useSaveThumbnail";
import { useSelectLocalThumbnail } from "#hooks/actions/tv/useSelectLocalThumbnail";

const ThumbnailSelectionModal = ({ open, media, episode, type, onOpenChange, onClose }: { open: boolean; media: MediaListed, episode?: Episode, type: string, onOpenChange: (open: boolean) => void; onClose: () => void; }) => {
    const duration = episode ? episode.duration : media.duration;

    const [seconds, setSeconds] = useState<[number]>([0]);
    const debounced = Number(useDebounce(String(seconds[0]), 150));

    const { data: frame, isFetching, error } = useGetFramePreview(media.id, type, debounced, episode?.id);

    const { mutateAsync: saveThumbnail, isPending: isSaving } = useSaveThumbnail();
    const { mutateAsync: selectLocalThumbnail, isPending: isSelectingLocal } = useSelectLocalThumbnail();
    const localImageInputRef = useRef<HTMLInputElement>(null);

    const handleSelectLocalImage = async (image: File) => {
        try {
            const result = await selectLocalThumbnail({ mediaId: media.id, type, image, episodeId: episode?.id });
            showToast({ title: "Local thumbnail selected", message: result.message, type: "success" });
            onClose();
        } catch (error) {
            showToast({ title: "Local thumbnail not selected", message: error instanceof Error ? error.message : "An unexpected error occurred", type: "error" });
        }
    };

    const handleSaveThumbnail = async () => {
        if (!media) return;
        try {
            const result = await saveThumbnail({ mediaId: media.id, type, seconds: seconds[0], episodeId: episode?.id });
            if (!result.success) {
                showToast({
                    title: "Thumbnail not saved",
                    message: result.message,
                    type: "error",
                });
            } else {
                showToast({
                    title: "Thumbnail saved",
                    message: result.message,
                    type: "success",
                });
                onClose();
            }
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
            <DialogContent className="w-[min(75vw,550px)] max-w-none gap-0 overflow-hidden rounded-2xl border border-white/10 bg-zinc-950/95 p-0 text-white shadow-2xl backdrop-blur-xl sm:max-w-none">
                <DialogHeader className="border-b border-white/10 px-6 pb-4 pt-5 pr-14">
                    <div className="mb-2 flex items-center gap-2 text-xs font-medium uppercase tracking-[0.18em] text-white/45">
                        <Camera size={15} /> {episode ? "Episode thumbnail" : "Movie thumbnail"}
                    </div>
                    <DialogTitle className="text-xl font-light tracking-tight">Choose a frame</DialogTitle>
                    <DialogDescription className="mt-1 text-sm text-white/50">
                        Pick a frame of <span className="text-white/80">{media.title}{episode && ` - ${episode.title}`}</span> to use as its thumbnail, or choose an image from your computer.
                    </DialogDescription>
                </DialogHeader>

                <div className="space-y-3 px-6 py-4">
                    <div className="group relative aspect-video overflow-hidden rounded-xl border border-white/10 bg-black/40 shadow-xl shadow-black/30 ring-1 ring-inset ring-white/5">
                        {frame
                            ? <img src={frame} className="h-full w-full object-cover" />
                            : !media.folder
                                ? (
                                    <div className="absolute inset-0 flex items-center justify-center bg-black/55 px-6 text-center text-xs text-rose-100/70">
                                        No video file found for this media.
                                    </div>
                                )
                                : <div className="absolute inset-0 animate-pulse bg-white/5" />
                        }
                        <div className="absolute inset-x-0 top-0 flex items-center justify-between bg-linear-to-b from-black/65 to-transparent p-3">
                            <span className="rounded-md border border-white/10 bg-black/35 px-2 py-1 text-[10px] font-medium uppercase tracking-[.14em] text-white/65 backdrop-blur-sm">
                                Frame preview
                            </span>
                            {isFetching && (
                                <span className="inline-flex items-center gap-1.5 rounded-md border border-cyan-100/15 bg-black/40 px-2 py-1 text-[10px] text-cyan-50/75 backdrop-blur-sm">
                                    <LoaderCircle size={12} className="animate-spin" /> Updating
                                </span>
                            )}
                        </div>
                        <span className="absolute bottom-3 right-3 rounded-md border border-white/10 bg-black/55 px-2 py-1 font-mono text-[11px] tabular-nums text-white/80 backdrop-blur-sm">
                            {formatSeconds(seconds[0])}
                        </span>
                        {error && !frame && (
                            <div className="absolute inset-0 flex items-center justify-center bg-black/55 px-6 text-center text-xs text-rose-100/70">
                                The frame could not be extracted.
                            </div>
                        )}
                    </div>
                    <div className="space-y-3 rounded-xl border border-white/8 bg-white/2.5 p-3">
                        <SliderInput
                            label="Position"
                            indicator={(value) => `${formatSeconds(value[0])} / ${formatMinutes(duration || 0)}`}
                            value={seconds}
                            min={0} max={(duration || 0) * 60}
                            disabled={!duration || duration === 0}
                            onCommit={(value) => setSeconds([value[0]])}
                        />
                        <div className="flex flex-wrap items-center gap-2 border-t border-white/6 pt-2.5">
                            <div className="w-full inline-flex items-center justify-between gap-1 rounded-lg border border-white/8 bg-black/20 p-1">
                                {[
                                    { amount: -60, label: "60 seconds back", icon: Rewind, text: "60s" },
                                    { amount: -30, label: "30 seconds back", icon: Rewind, text: "30s" },
                                    { amount: -10, label: "10 seconds back", icon: Rewind, text: "10s" },
                                    { amount: 10, label: "10 seconds forward", icon: FastForward, text: "10s" },
                                    { amount: 30, label: "30 seconds forward", icon: FastForward, text: "30s" },
                                    { amount: 60, label: "60 seconds forward", icon: FastForward, text: "60s" },
                                ].map(({ amount, label, icon: Icon, text }) => (
                                    <Button
                                        key={amount}
                                        type="button"
                                        variant="ghost"
                                        size="xs"
                                        title={label}
                                        disabled={!duration || duration === 0}
                                        onClick={() => setSeconds((current) => [Math.max(0, Math.min(current[0] + amount, (duration || 0) * 60))])}
                                        className="h-7 min-w-11 gap-1 rounded-md px-1.5 text-[10px] text-white/55 hover:bg-white/10 hover:text-white disabled:pointer-events-none disabled:opacity-30"
                                    >
                                        <Icon size={13} />{text}
                                    </Button>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>

                <DialogFooter className="flex items-center justify-between gap-4 border-t border-white/10 px-6 py-2">
                    <div className="flex items-center gap-2 text-[11px] text-white/35">
                        <span className="size-1.5 rounded-full bg-cyan-200/70 shadow-[0_0_8px] shadow-cyan-200/40" />Frames are read from the local video file
                    </div>
                    <div className="flex gap-2">
                        <input
                            ref={localImageInputRef}
                            type="file"
                            accept="image/jpeg,image/png,image/gif,image/bmp,image/webp"
                            className="hidden"
                            onChange={(event) => {
                                const file = event.target.files?.[0];
                                if (file) void handleSelectLocalImage(file);
                                event.currentTarget.value = "";
                            }}
                        />
                        <Button
                            type="button"
                            variant="ghost"
                            size="xs"
                            disabled={isSelectingLocal}
                            onClick={() => localImageInputRef.current?.click()}
                            className="h-8 rounded-lg border border-white/10 bg-white/2.5 px-3 text-white/55 hover:border-white/20 hover:bg-white/10 hover:text-white"
                        >
                            {isSelectingLocal ? "Saving…" : "Choose local image"}
                        </Button>
                        <Button
                            type="button" size="xs"
                            disabled={isSaving || !frame}
                            onClick={handleSaveThumbnail}
                            className="h-8 gap-1.5 rounded-lg bg-cyan-100 px-3 text-zinc-950 hover:bg-cyan-50 disabled:bg-cyan-100/35 disabled:text-zinc-950/55"
                        >
                            {isSaving ? "Saving…" : "Select"}
                        </Button>
                    </div>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
};

export default ThumbnailSelectionModal;

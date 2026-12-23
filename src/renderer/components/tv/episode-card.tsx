import { Episode, Media, MediaMetadata } from "#types/common";
import { formatDateShort, formatMinutes, formatSeconds, showToast } from "#utils/common";
import { Check, Clock3, FilePlus2, Image, LoaderCircle, Play, Subtitles, Trash2, Video } from "lucide-react";
import EpisodeStreamMetadata from "./episode-metadata";
import { Button } from "#components/ui/button";
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuSeparator, ContextMenuTrigger } from "#components/ui/context-menu";
import { useAskAlert } from "#hooks/common/useAskAlert";
import { useDeleteEpisodeFile } from "#hooks/actions/tv/useDeleteEpisodeFile";
import ConfirmationAlert from "#components/modals/confirmation-alert";
import { useRef, useState } from "react";
import { useChangeEpisodeFile } from "#hooks/actions/tv/useChangeEpisodeFile";
import { useDeleteEpisode } from "#hooks/actions/tv/useDeleteEpisode";
import SubtitlesSearchModal from "#components/modals/movies/subtitles-search";
import { useCalculateHash } from "#hooks/actions/subtitles/useCalculateHash";
import { Anime } from "#types/anime";
import { TvShow } from "#types/tv";
import { Movie } from "#types/movies";

const EpisodeCard = ({ episode, media, type, playButton, progressOption, onThumbnailSelect, metadata, watched = false }: { episode: Episode; media: TvShow | Anime | Movie, type: string, playButton: React.ReactNode, progressOption?: React.ReactNode, onThumbnailSelect: () => void, metadata?: MediaMetadata, watched?: boolean }) => {
    const thumbnail = episode.thumbnail || media.backdrop;
    const duration = formatMinutes(episode.duration ?? 0);
    const episodeNumber = episode.number ?? 0;
    const lastPlaytime = episode.lastPlaytime ?? 0;

    const fileInputRef = useRef<HTMLInputElement>(null);

    const changeEpisodeFile = useChangeEpisodeFile();

    const handleChangeEpisodeFile = async (file: File) => {
        try {
            const result = await changeEpisodeFile.mutateAsync({ mediaId: media.id, type: type, episodeId: episode.id, file: file });
            showToast({
                title: "Episode file changed",
                message: result.message,
                type: result.success ? "success" : "error",
            });
        } catch (error) {
            showToast({
                title: "Episode file not changed",
                message: error instanceof Error ? error.message : "An unexpected error occurred",
                type: "error",
            });
        }
    };

    const { ask: deleteAsk, alertProps: deleteAlertProps } = useAskAlert("confirm");

    const deleteEpisodeFile = useDeleteEpisodeFile();

    const handleDeleteEpisodeFile = async () => {
        if (!episode || !media) return;
        const confirmAnswer = await deleteAsk();
        if (confirmAnswer !== 'confirm') return;
        try {
            const result = await deleteEpisodeFile.mutateAsync({ mediaId: media.id, type: type, episodeId: episode.id });
            showToast({
                title: result.success ? "Episode file removed" : "Episode file not removed",
                message: result.message,
                type: result.success ? "success" : "error",
            });
        } catch (error) {
            showToast({
                title: "Episode file not removed",
                message: error instanceof Error ? error.message : "An unexpected error occurred",
                type: "error",
            });
        }
    }

    const { ask: deleteEpisodeAsk, alertProps: deleteEpisodeAlertProps } = useAskAlert("confirm");

    const deleteEpisode = useDeleteEpisode();

    const handleDeleteEpisode = async () => {
        if (!episode || !media) return;
        const confirmAnswer = await deleteEpisodeAsk();
        if (confirmAnswer !== 'confirm') return;
        try {
            const result = await deleteEpisode.mutateAsync({ mediaId: media.id, type: type, episodeId: episode.id });
            showToast({
                title: result.success ? "Episode file removed" : "Episode file not removed",
                message: result.message,
                type: result.success ? "success" : "error",
            });
        } catch (error) {
            showToast({
                title: "Episode file not removed",
                message: error instanceof Error ? error.message : "An unexpected error occurred",
                type: "error",
            });
        }
    }

    const [openSubtitleSearch, setOpenSubtitleSearch] = useState(false);
    const [openContextMenu, setOpenContextMenu] = useState(false);
    const subtitleSearchRequested = useRef(false);
    const { mutateAsync: calculateHash, isPending: isCalculatingHash } = useCalculateHash();

    const handleSearchSubtitles = async () => {
        if (!episode) return;
        if (!episode.ohash) {
            try {
                const result = await calculateHash({ mediaId: episode.id, type: "episode" });
                if (!result.success) {
                    showToast({
                        title: "Error calculating hash",
                        message: result.message,
                        type: "error",
                    });
                    return;
                }
            } catch (error) {
                showToast({
                    title: "Could not calculate hash",
                    message: error instanceof Error ? error.message : "An unexpected error occurred",
                    type: "error",
                });
                return;
            }
        }
        setOpenSubtitleSearch(true);
    };

    const handleSubtitleSearchClick = async (event: React.MouseEvent) => {
        event.preventDefault();
        subtitleSearchRequested.current = true;
        try {
            await handleSearchSubtitles();
        } finally {
            subtitleSearchRequested.current = false;
            setOpenContextMenu(false);
        }
    };

    return (
        <>
            <ContextMenu
                open={openContextMenu}
                onOpenChange={(open) => { if (open || !subtitleSearchRequested.current) setOpenContextMenu(open) }}
            >
                <ContextMenuTrigger className="block w-full rounded-xl text-left">
                    <article className={`flex items-center gap-3 rounded-xl border p-3 transition ${watched ? "border-cyan-100/15 bg-cyan-100/4 hover:border-cyan-100/25 hover:bg-cyan-100/6" : "border-white/8 bg-black/15 hover:border-white/15 hover:bg-white/4"}`}>
                        <div className={`relative h-16 w-28 shrink-0 overflow-hidden rounded-lg ${watched ? "ring-1 ring-inset ring-cyan-100/20" : ""}`}>
                            {thumbnail
                                ? <img src={thumbnail} className="absolute inset-0 size-full object-cover" />
                                : <div className="absolute inset-0 -z-20 flex items-center justify-center bg-zinc-950/80" />
                            }
                            <span className="absolute bottom-1 right-1 rounded bg-black/70 px-1 text-[9px]">
                                {duration}
                            </span>
                        </div>
                        <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                                <span className="shrink-0 text-xs font-semibold tabular-nums text-cyan-100/55">{String(episodeNumber).padStart(2, "0")}</span>
                                <h3 className={`truncate text-sm font-medium ${watched ? "text-white/95" : "text-white/85"}`}>{episode.title || "Untitled episode"}</h3>
                            </div>
                            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-white/40">
                                <span className="inline-flex items-center gap-1">
                                    <Clock3 size={10} /> Last watched: {episode.lastWatched ? formatDateShort(episode.lastWatched) : "Never"}
                                </span>
                                <span className="inline-flex items-center gap-1">
                                    {watched ? <><Check size={10} /> Watched</> : <><Play size={10} /> {lastPlaytime > 0 ? `Resume at ${formatSeconds(lastPlaytime)}` : "Not started"}</>}
                                </span>
                            </div>
                            <div className="mt-2">
                                {metadata &&
                                    <EpisodeStreamMetadata
                                        episode={episode}
                                        commonResolution={metadata.resolution?.tag ?? ""}
                                        selectedAudioLanguage={metadata.audioLanguage}
                                        selectedSubtitleLanguage={metadata.subtitleLanguage}
                                    />
                                }
                            </div>
                        </div>
                        {episode.filename ? (
                            <>{playButton}</>
                        ) : (
                            <>
                                <input
                                    ref={fileInputRef}
                                    type="file"
                                    accept="video/*"
                                    className="hidden"
                                    onChange={async (event) => {
                                        const file = event.target.files?.[0];
                                        if (file) await handleChangeEpisodeFile(file);

                                    }}
                                />
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    title="Play episode"
                                    disabled={!media.folder}
                                    onClick={() => fileInputRef.current?.click()}
                                    className="cursor-pointer size-8 shrink-0 text-white/50 hover:bg-white/10 hover:text-white"
                                >
                                    <FilePlus2 size={13} />
                                </Button>
                            </>
                        )}
                    </article>
                </ContextMenuTrigger>
                <ContextMenuContent className="min-w-48 rounded-xl border-white/10 bg-black/70 p-1 text-white shadow-2xl backdrop-blur-xl">
                    <ContextMenuItem
                        className="rounded-lg px-2 py-1 text-sm font-light data-highlighted:bg-white/10 data-highlighted:text-white"
                        onClick={() => onThumbnailSelect()}
                    >
                        <Image size={14} /> Change thumbnail image
                    </ContextMenuItem>
                    {progressOption && (
                        <>
                            {progressOption}
                        </>
                    )}
                    {media.folder && (
                        <>
                            {episode.tmdbId && (
                                <>
                                    <ContextMenuSeparator className="bg-white/10" />
                                    <ContextMenuItem
                                        className="rounded-lg px-2 py-1 text-sm font-light data-highlighted:bg-white/10 data-highlighted:text-white"
                                        disabled={isCalculatingHash}
                                        onClick={handleSubtitleSearchClick}
                                    >
                                        {isCalculatingHash
                                            ? <LoaderCircle size={14} className="animate-spin" />
                                            : <Subtitles size={14} />
                                        }
                                        {isCalculatingHash ? "Calculating hash..." : "Search subtitles"}
                                    </ContextMenuItem>
                                </>
                            )}
                            <ContextMenuSeparator className="bg-white/10" />
                            <ContextMenuItem
                                onClick={() => fileInputRef.current?.click()}
                                className="rounded-lg px-2 py-1 text-sm font-light data-highlighted:bg-white/10 data-highlighted:text-white"
                            >
                                <Video size={14} /> Change video file
                            </ContextMenuItem>
                            <ContextMenuItem
                                onClick={handleDeleteEpisodeFile}
                                className="rounded-lg px-2 py-1 text-sm font-light text-red-400 data-highlighted:bg-red-500/15 data-highlighted:text-red-300"
                            >
                                <Trash2 size={14} /> Remove video file
                            </ContextMenuItem>
                        </>
                    )}
                    {episode.groupId && (
                        <>
                            <ContextMenuSeparator className="bg-white/10" />
                            <ContextMenuItem
                                onClick={handleDeleteEpisode}
                                className="rounded-lg px-2 py-1 text-sm font-light text-red-400 data-highlighted:bg-red-500/15 data-highlighted:text-red-300"
                            >
                                <Trash2 size={14} /> Remove episode
                            </ContextMenuItem>
                        </>
                    )}
                </ContextMenuContent>
            </ContextMenu>
            {deleteAlertProps.open && (
                <ConfirmationAlert
                    open={deleteAlertProps.open}
                    onOpenChange={deleteAlertProps.onOpenChange}
                    title="Delete this episode?"
                    description="This will unset the video file for this episode. Your files will not be deleted."
                    actionLabel="Remove"
                    destructive
                    onAction={deleteAlertProps.onAction}
                />
            )}
            {deleteEpisodeAlertProps.open && (
                <ConfirmationAlert
                    open={deleteEpisodeAlertProps.open}
                    onOpenChange={deleteEpisodeAlertProps.onOpenChange}
                    title="Delete this episode?"
                    description="This will delete this episode from the database. Groups related to a remote entry require their full episode list and deleting an episode will delete the whole group. Your files will not be deleted from your computer."
                    actionLabel="Remove"
                    destructive
                    onAction={deleteEpisodeAlertProps.onAction}
                />
            )}
            {openSubtitleSearch && (
                <SubtitlesSearchModal
                    open={openSubtitleSearch}
                    onOpenChange={setOpenSubtitleSearch}
                    media={episode}
                    type="episode"
                    onClose={() => setOpenSubtitleSearch(false)}
                />
            )}
        </>
    )
}

export default EpisodeCard;

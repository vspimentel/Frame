import {
    ContextMenu,
    ContextMenuContent,
    ContextMenuItem,
    ContextMenuSeparator,
    ContextMenuTrigger,
} from "#components/ui/context-menu";
import { CalendarDays, Clapperboard, Clock3, FolderInput, FolderOpen, Image, MonitorPlay, Play, RotateCcw, Sparkles, Star, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import DOMPurify from "dompurify";
import PosterFallback from "#components/fallbacks/poster-fallback";
import { Link, useNavigate } from "react-router";
import { Anime } from "#types/anime";
import { Button } from "#components/ui/button";
import { ANIME_FORMATS_LABELS, ANIME_SEASONS_LABELS, MAX_RATING_VALUES } from "#utils/constants";
import { showToast } from "#utils/common";
import { useAppContext } from "#hooks/common/usePageContext";
import { calculateRating } from "#utils/details";
import ConfirmationAlert from "#components/modals/confirmation-alert";
import { useRemoveAnimeEntry } from "#hooks/actions/anime/useRemoveAnimeEntry";
import { useAskAlert } from "#hooks/common/useAskAlert";
import { useAddAnimeFolder } from "#hooks/actions/anime/useAddAnimeFolder";
import { useResetAnimeProgress } from "#hooks/actions/anime/useResetAnimeProgress";
import { useDropAnime } from "#hooks/actions/anime/useDropAnime";
import { useAnilistSession } from "#hooks/services/config/useAnilistSession";

const AnimeCard = ({ anime, onChangeAnime, onChangePoster, layout }: { anime: Anime; onChangeAnime: (anime: Anime) => void; onChangePoster: (anime: Anime) => void; layout: string }) => {
    const { config } = useAppContext();

    const [openMenu, setOpenMenu] = useState(false);

    useEffect(() => {
        const handleScroll = () => setOpenMenu(false);
        window.addEventListener("scroll", handleScroll, true);
        return () => window.removeEventListener("scroll", handleScroll, true);
    }, []);

    const handleOpenAnimeFolder = async () => {
        if (!anime || !anime.folder) return;
        const result = await window.electron.openFolder("anime", anime.folder, (anime.root || undefined));
        if (!result.success) showToast({
            title: "Error opening anime folder",
            message: result.message,
            type: "error",
        });
    }

    const { isMovie, progress, episodes, episodesShort, genres } = useMemo(() => {
        const isMovie = anime.format && anime.format === "MOVIE";

        const progress = anime.episodes && anime.episodes > 0 ? Math.round((anime.episodesWatched / anime.episodes) * 100) : 0;

        const episodes = isMovie
            ? anime.duration ? `${anime.duration} minutes` : "—"
            : anime.episodes ? `${anime.episodes} episodes` : "—";

        const episodesShort = isMovie
            ? anime.duration ? `${anime.duration} min` : "—"
            : anime.episodes ? `${anime.episodes} eps` : "—";

        const genres: string[] = anime?.genres ? JSON.parse(anime.genres) : [];

        return { isMovie, progress, episodes, episodesShort, genres };
    }, [anime]);


    const addAnimeFolder = useAddAnimeFolder();

    const handleAddAnimeFolder = async () => {
        if (!anime) return;
        const folder = await window.electron.selectDirectory("movie");
        if (!folder) {
            showToast({
                title: "Folder not selected",
                message: "No folder was selected or the selected folder is invalid.",
                type: "error",
            });
            return;
        }
        try {
            const result = await addAnimeFolder.mutateAsync({ animeId: anime.id, folderPath: folder });
            showToast({
                title: "Folder added",
                message: result.message,
                type: result.success ? "success" : "error",
            });
        } catch (error) {
            showToast({
                title: "Folder not added",
                message: error instanceof Error ? error.message : "An unexpected error occurred",
                type: "error",
            });
        }
    }

    const { ask: confirmResetAsk, alertProps: confirmResetAlertProps } = useAskAlert("confirm");
    const { mutateAsync: resetAnimeProgress } = useResetAnimeProgress();

    const handleResetProgress = async () => {
        if (!anime) return;
        const confirmResetAnswer = await confirmResetAsk();
        if (confirmResetAnswer !== 'confirm') return;
        try {
            const result = await resetAnimeProgress({ animeId: anime.id, episode: 1 });
            showToast({
                title: result.success ? "Anime progress reset" : "Anime progress not reset",
                message: result.message,
                type: result.success ? "success" : "error",
            });
        } catch (error) {
            showToast({
                title: "Anime progress not reset",
                message: error instanceof Error ? error.message : "An unexpected error occurred",
                type: "error",
            });
        }
    }

    const { username } = useAnilistSession();

    const { ask: confirmDropAsk, alertProps: confirmDropAlertProps } = useAskAlert("confirm");
    const { mutateAsync: dropAnime } = useDropAnime();

    const handleDropAnime = async () => {
        if (!anime) return;
        const confirmDropAnswer = await confirmDropAsk();
        if (confirmDropAnswer !== 'confirm') return;
        try {
            const result = await dropAnime({ animeId: anime.id });
            showToast({
                title: result.success ? "Anime dropped" : "Anime not dropped",
                message: result.message,
                type: result.success ? "success" : "error",
            });
        } catch (error) {
            showToast({
                title: "Anime could not be dropped",
                message: error instanceof Error ? error.message : "An unexpected error occurred",
                type: "error",
            });
        }
    }

    const { ask: confirmDeleteAsk, alertProps: confirmDeleteAlertProps } = useAskAlert("confirm");

    const removeAnimeEntry = useRemoveAnimeEntry();

    const handleRemoveAnimeEntry = async () => {
        if (!anime) return;
        const confirmDeleteAnswer = await confirmDeleteAsk();
        if (confirmDeleteAnswer !== 'confirm') return;
        try {
            const result = await removeAnimeEntry.mutateAsync({ animeId: anime.id });
            showToast({
                title: result.success ? "Anime entry removed" : "Anime entry not removed",
                message: result.message,
                type: result.success ? "success" : "error",
            });
        } catch (error) {
            showToast({
                title: "Anime entry not removed",
                message: error instanceof Error ? error.message : "An unexpected error occurred",
                type: "error",
            });
        }
    }

    const navigate = useNavigate();
    const handlePlayAnime = () => {
        if (!anime) return;
        navigate(`/anime/${anime.id}?play=true`);
    }

    const ratingMax = MAX_RATING_VALUES[config?.animePreferences.ratingSystem || "over5"];

    return (
        <>
            <ContextMenu open={openMenu} onOpenChange={setOpenMenu}>
                <ContextMenuTrigger>
                    {layout === "poster" || layout === "compact" ? (
                        <div className={`group flex flex-col ${layout === "compact" ? "gap-2" : "gap-3"}`}>
                            <Link
                                to={`/anime/${anime.id}`}
                                className={`relative block aspect-2/3 w-full overflow-hidden border border-white/10 bg-white/4 transition duration-300 group-hover:-translate-y-1 group-hover:border-white/25 group-hover:shadow-cyan-950/30 ${layout === "compact" ? "rounded-lg shadow-md" : "rounded-xl shadow-xl shadow-black/30"}`}
                            >
                                {anime.poster
                                    ? <img src={anime.poster} loading="lazy" className="h-full w-full object-cover" />
                                    : <PosterFallback iconSize={layout === "compact" ? 32 : 50} type="anime" />
                                }
                                <div className="pointer-events-none absolute inset-0 bg-linear-to-t from-black/65 via-transparent to-white/4 opacity-80" />
                                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-linear-to-t from-black/45 to-transparent" />
                                {anime.rating !== null && anime.rating !== 0 && (
                                    <span className="absolute left-2 top-2 z-10 inline-flex h-6 items-center gap-1 rounded-md border border-amber-100/15 bg-black/55 px-1.5 text-[10px] font-medium tabular-nums text-amber-100/90 shadow-sm backdrop-blur-md">
                                        <Star size={11} fill="currentColor" />{calculateRating(anime.rating, config?.animePreferences.ratingSystem || "over5")}<span className="text-white/30">/{ratingMax}</span>
                                    </span>
                                )}
                                {!isMovie && (
                                    <span className="absolute bottom-2 right-2 z-10 rounded-md border border-white/15 bg-black/65 px-1.5 py-1 text-[10px] font-medium tabular-nums text-white/80 shadow-sm backdrop-blur-md">
                                        {anime.episodesWatched}/{anime.episodes ?? "—"}
                                    </span>
                                )}
                                {anime.folder && (
                                    <div
                                        onClick={(event) => {
                                            event.preventDefault();
                                            event.stopPropagation();
                                            handlePlayAnime();
                                        }}
                                        className={`absolute left-1/2 top-1/2 z-10 flex -translate-x-1/2 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-white/35 bg-white/20 text-white opacity-0 shadow-lg shadow-black/20 backdrop-blur-md transition-all hover:scale-95 hover:brightness-110 group-hover:opacity-100 ${layout === "compact" ? "size-10" : "size-14"}`}
                                    >
                                        <Play fill="currentColor" size={layout === "compact" ? 20 : 32} />
                                    </div>
                                )}
                            </Link>
                            <div className={`flex min-w-0 flex-col ${layout === "compact" ? "gap-0.5 px-0.5" : "gap-1 px-0.5"}`}>
                                <Link to={`/anime/${anime.id}`} className={`${layout === "compact" ? "text-xs" : "text-sm"} truncate font-medium tracking-tight text-white/90 transition hover:text-cyan-100`}>
                                    {anime.title || anime.folder || "Untitled anime"}
                                </Link>
                                <div className="flex justify-between items-center w-full">
                                    <div className="text-[11px] font-light tracking-wide text-white/40">
                                        {episodesShort}
                                    </div>
                                    <div className="text-[11px] font-light flex items-center tracking-wide text-white/40">
                                        <CalendarDays size={12} className="inline-block mr-1" />
                                        {anime.seasonYear ?? "—"}
                                    </div>
                                </div>
                            </div>
                        </div>
                    ) : layout === "list" ? (
                        <Link to={`/anime/${anime.id}`} className="group flex min-h-32 items-center gap-5 rounded-2xl border border-white/8 bg-white/2.5 p-4 transition hover:border-white/15 hover:bg-white/4.5 sm:min-h-36 sm:gap-6 sm:p-5">
                            <div className="h-24 w-16 shrink-0 overflow-hidden rounded-lg border border-white/10 bg-white/5 sm:h-28 sm:w-19">
                                {anime.poster
                                    ? <img src={anime.poster} loading="lazy" className="h-full w-full object-cover" />
                                    : <PosterFallback iconSize={22} type="anime" />
                                }
                            </div>
                            <div className="min-w-0 flex-1">
                                <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1">
                                    <span className="min-w-0 truncate text-base font-medium tracking-tight text-white/90 transition group-hover:text-cyan-100 sm:text-lg">
                                        {anime.title || anime.folder || "Untitled anime"}
                                    </span>
                                    {anime.rating !== null && anime.rating !== 0 && (
                                        <span className="inline-flex h-6 shrink-0 items-center gap-1 rounded-md border border-amber-100/12 bg-amber-100/5 px-1.5 text-[10px] font-medium tabular-nums text-amber-100/80">
                                            <Star size={11} fill="currentColor" />{calculateRating(anime.rating, config?.animePreferences.ratingSystem || "over5")}<span className="text-white/30">/{ratingMax}</span>
                                        </span>
                                    )}
                                </div>
                                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-white/45">
                                    <span className="flex items-center gap-1.5">
                                        <Clapperboard size={14} /> {anime.format ? ANIME_FORMATS_LABELS[anime.format] : "Unknown"}
                                    </span>
                                    <span className="flex items-center gap-1.5">
                                        {anime.format === "movie" ? <Clock3 size={14} /> : <MonitorPlay size={14} />} {episodes !== "—" ? episodes : "Unknown"}
                                    </span>

                                    <span className="flex items-center gap-1.5">
                                        <CalendarDays size={14} /> {anime.season ? `${ANIME_SEASONS_LABELS[anime.season]}` : "Unknown"} {anime.seasonYear ?? ""}
                                    </span>
                                </div>
                                <div className="review-content mt-3 line-clamp-2 text-xs leading-relaxed text-white/35">
                                    <div dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(anime.description || "No description available for this title.") }} />
                                </div>
                                {!isMovie && <div className="mt-4">
                                    <div className="h-1 overflow-hidden rounded-full bg-white/8">
                                        <div className="h-full rounded-full bg-cyan-100/60" style={{ width: `${progress}%` }} />
                                    </div>
                                    <p className="mt-1 text-[10px] text-white/30">
                                        Episode {anime.episodesWatched} of {anime.episodes ?? "—"}
                                    </p>
                                </div>}
                            </div>
                            {anime.folder &&
                                <Button
                                    variant="ghost" size="icon"
                                    onClick={(event) => {
                                        event.preventDefault();
                                        event.stopPropagation();
                                        handlePlayAnime();
                                    }}
                                    className="size-10 shrink-0 rounded-full border border-white/10 bg-white/5 text-white/65 hover:border-cyan-100/25 hover:bg-cyan-100/10 hover:text-cyan-50"
                                >
                                    <Play size={16} fill="currentColor" />
                                </Button>
                            }
                        </Link>
                    ) : (
                        <Link to={`/anime/${anime.id}`} className="group flex flex-col rounded-2xl border border-white/8 bg-white/2.5 p-4 transition hover:border-white/15 hover:bg-white/4.5 sm:p-5">
                            <div className="flex flex-col gap-5 sm:flex-row">
                                <div className="h-44 w-29 shrink-0 self-center overflow-hidden rounded-xl border border-white/10 bg-white/5 sm:self-start">
                                    {anime.poster
                                        ? <img src={anime.poster} loading="lazy" className="h-full w-full object-cover" />
                                        : <PosterFallback iconSize={30} type="anime" />
                                    }
                                </div>
                                <div className="min-w-0 flex-1">
                                    <div className="flex items-start justify-between gap-4">
                                        <div className="min-w-0">
                                            <div className="mb-2 text-[10px] font-medium uppercase tracking-[0.18em] text-cyan-100/45">Anime details</div>
                                            <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1">
                                                <span className="min-w-0 max-w-full truncate text-lg font-medium tracking-tight text-white/90 sm:text-xl">
                                                    {anime.title || anime.folder || "Untitled anime"}
                                                </span>
                                                {anime.rating !== null && anime.rating !== 0 && (
                                                    <span className="inline-flex h-6 shrink-0 items-center gap-1 rounded-md border border-amber-100/12 bg-amber-100/5 px-1.5 text-[10px] font-medium tabular-nums text-amber-100/80">
                                                        <Star size={11} fill="currentColor" />{calculateRating(anime.rating, config?.animePreferences.ratingSystem || "over5")}<span className="text-white/30">/{ratingMax}</span>
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                        {anime.folder &&
                                            <Button
                                                variant="ghost" size="icon"
                                                onClick={(event) => { event.preventDefault(); event.stopPropagation(); handlePlayAnime(); }}
                                                className="size-10 shrink-0 rounded-full border border-white/10 bg-white/5 text-white/65 hover:border-cyan-100/25 hover:bg-cyan-100/10 hover:text-cyan-50"
                                            >
                                                <Play size={16} fill="currentColor" />
                                            </Button>
                                        }
                                    </div>

                                    <div className="review-content mt-2 max-w-3xl line-clamp-3 text-sm leading-relaxed text-white/40">
                                        <div dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(anime.description || "No description available for this title.") }} />
                                    </div>

                                    <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
                                        {[
                                            ["Format", anime.format ? ANIME_FORMATS_LABELS[anime.format] : "Unknown"],
                                            ["Season", `${anime.season ? ANIME_SEASONS_LABELS[anime.season] : "Unknown"} ${anime.seasonYear ?? ""}`],
                                            [`${isMovie ? "Duration" : "Episodes"}`, episodes !== "—" ? episodes : "Unknown"],
                                            ["Genre", genres.length > 0 ? genres.slice(0, 2).join(", ") : "Unknown"],
                                        ].map(([label, value]) => (
                                            <div key={label} className="rounded-xl border border-white/6 bg-black/15 px-3 py-2.5">
                                                <div className="text-[10px] uppercase tracking-[0.12em] text-white/30">{label}</div>
                                                <div className="mt-1 truncate text-xs text-white/70">{value}</div>
                                            </div>
                                        ))}
                                    </div>
                                    {!isMovie && <div className="mt-4">
                                        <div className="h-1 overflow-hidden rounded-full bg-white/8">
                                            <div className="h-full rounded-full bg-cyan-100/60" style={{ width: `${progress}%` }} />
                                        </div>
                                        <p className="mt-1 text-[10px] text-white/30">
                                            Episode {anime.episodesWatched} of {anime.episodes ?? "—"}
                                        </p>
                                    </div>}
                                </div>
                            </div>
                        </Link>
                    )}
                </ContextMenuTrigger>
                <ContextMenuContent className="min-w-48 rounded-xl border-white/10 bg-black/70 p-1 text-white shadow-2xl backdrop-blur-xl">
                    {anime.folder &&
                        <ContextMenuItem
                            onClick={handleOpenAnimeFolder}
                            className="rounded-lg px-2 py-1 text-sm font-light data-highlighted:bg-white/10 data-highlighted:text-white"
                        >
                            <FolderOpen size={14} /> Open folder
                        </ContextMenuItem>
                    }
                    <ContextMenuItem
                        onClick={handleAddAnimeFolder}
                        className="rounded-lg px-2 py-1 text-sm font-light data-highlighted:bg-white/10 data-highlighted:text-white"
                    >
                        <FolderInput size={14} /> {anime.folder ? "Change folder" : "Select folder"}
                    </ContextMenuItem>
                    <ContextMenuSeparator className="bg-white/10" />
                    <ContextMenuItem
                        onClick={() => { onChangeAnime(anime); }}
                        className="rounded-lg px-2 py-1 text-sm font-light data-highlighted:bg-white/10 data-highlighted:text-white"
                    >
                        <Sparkles size={14} /> Change anime
                    </ContextMenuItem>
                    <ContextMenuItem
                        onClick={() => { onChangePoster(anime); }}
                        className="rounded-lg px-2 py-1 text-sm font-light data-highlighted:bg-white/10 data-highlighted:text-white"
                    >
                        <Image size={14} /> Change anime poster
                    </ContextMenuItem>
                    <ContextMenuSeparator className="bg-white/10" />
                    <ContextMenuItem
                        onClick={handleResetProgress}
                        className="rounded-lg px-2 py-1 text-sm font-light data-highlighted:bg-white/10 data-highlighted:text-white"
                    >
                        <RotateCcw size={14} /> Reset progress
                    </ContextMenuItem>
                    {username && anime.status === "watching" &&
                        <ContextMenuItem
                            onClick={handleDropAnime}
                            className="rounded-lg px-2 py-1 text-sm font-light text-red-400 data-highlighted:bg-red-500/15 data-highlighted:text-red-300"
                        >
                            <Trash2 size={14} /> Drop anime
                        </ContextMenuItem>
                    }
                    <ContextMenuSeparator className="bg-white/10" />
                    <ContextMenuItem
                        onClick={handleRemoveAnimeEntry}
                        className="rounded-lg px-2 py-1 text-sm font-light text-red-400 data-highlighted:bg-red-500/15 data-highlighted:text-red-300"
                    >
                        <Trash2 size={14} /> Remove entry
                    </ContextMenuItem>
                </ContextMenuContent>
            </ContextMenu>
            {confirmDeleteAlertProps.open && (
                <ConfirmationAlert
                    open={confirmDeleteAlertProps.open}
                    onOpenChange={confirmDeleteAlertProps.onOpenChange}
                    title="Delete this anime?"
                    description="This will remove this anime from your anime collection. Your files will not be deleted from your computer."
                    actionLabel="Delete"
                    destructive
                    onAction={confirmDeleteAlertProps.onAction}
                />
            )}
            {confirmResetAlertProps.open && (
                <ConfirmationAlert
                    open={confirmResetAlertProps.open}
                    onOpenChange={confirmResetAlertProps.onOpenChange}
                    title="Reset this anime's progress?"
                    description="This will reset the progress of this anime on the app and Anilist if you're logged in."
                    actionLabel="Reset"
                    destructive
                    onAction={confirmResetAlertProps.onAction}
                />
            )}
            {confirmDropAlertProps.open && (
                <ConfirmationAlert
                    open={confirmDropAlertProps.open}
                    onOpenChange={confirmDropAlertProps.onOpenChange}
                    title="Drop this anime?"
                    description="This will change this anime's status to 'Dropped' on Anilist"
                    actionLabel="Drop"
                    destructive
                    onAction={confirmDropAlertProps.onAction}
                />
            )}
        </>
    );
};

export default AnimeCard;

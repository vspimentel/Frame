import PosterFallback from "#components/fallbacks/poster-fallback";
import ConfirmationAlert from "#components/modals/confirmation-alert";
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuSeparator, ContextMenuTrigger } from "#components/ui/context-menu";
import { useAddGameFolder } from "#hooks/actions/games/useAddGameFolder";
import { useRemoveGameEntry } from "#hooks/actions/games/useRemoveGameEntry";
import { useAskAlert } from "#hooks/common/useAskAlert";
import { useAppContext } from "#hooks/common/usePageContext";
import { Game } from "#types/game";
import { Genre } from "#types/movies";
import pc from "../../../../assets/pc.svg";
import ps from "../../../../assets/ps.svg";
import { formatDate, getYearFromDate, showToast } from "#utils/common";
import { MAX_RATING_VALUES } from "#utils/constants";
import { calculateRating } from "#utils/details";
import { CalendarDays, File, FolderInput, FolderOpen, Gamepad2, Image, Play, Star, Trash2 } from "lucide-react";
import prettyBytes from "pretty-bytes";
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router";
import { GamePlatformModal } from "#components/modals/games/game-platform";

const GameCard = ({ game, onChangeGame, onChangePoster, layout }: { game: Game; onChangeGame: (game: Game) => void; onChangePoster: (game: Game) => void; layout: string }) => {
    const { config } = useAppContext();

    const [openMenu, setOpenMenu] = useState(false);
    const [openPlatform, setOpenPlatform] = useState(false);

    useEffect(() => {
        const handleScroll = () => setOpenMenu(false);
        window.addEventListener("scroll", handleScroll, true);
        return () => window.removeEventListener("scroll", handleScroll, true);
    }, []);

    const handleOpenGameFolder = async () => {
        if (!game || !game.folder) return;
        const result = await window.electron.openFolder("games", game.folder, (game.root || undefined));
        if (!result.success) showToast({
            title: "Error opening game folder",
            message: result.message,
            type: "error",
        });
    }

    const addGameFolder = useAddGameFolder();

    const handleAddGameFolder = async () => {
        if (!game) return;
        const folder = await window.electron.selectDirectory("game");
        if (!folder) {
            showToast({
                title: "Folder not selected",
                message: "No folder was selected or the selected folder is invalid.",
                type: "error",
            });
            return;
        }
        try {
            const result = await addGameFolder.mutateAsync({ gameId: game.id, folderPath: folder });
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

    const { ask: confirmAsk, alertProps: deleteAlertProps } = useAskAlert("confirm");

    const removeGameEntry = useRemoveGameEntry();

    const handleRemoveGameEntry = async () => {
        if (!game) return;
        const confirmAnswer = await confirmAsk();
        if (confirmAnswer !== 'confirm') return;
        try {
            const result = await removeGameEntry.mutateAsync({ gameId: game.id });
            showToast({
                title: result.success ? "Game entry removed" : "Game entry not removed",
                message: result.message,
                type: result.success ? "success" : "error",
            });
        } catch (error) {
            showToast({
                title: "Game entry not removed",
                message: error instanceof Error ? error.message : "An unexpected error occurred",
                type: "error",
            });
        }
    }

    const navigate = useNavigate();


    const handlePlayGame = async () => {
        if (!game) return;
        navigate(`/games/${game.id}?play=true`);
    }


    const { genres } = useMemo(() => {
        const genres: string[] = game?.genres ? JSON.parse(game.genres).map((genre: Genre) => genre.name) : [];

        return { genres };
    }, [game]);


    const logos: Record<string, string> = { PC: pc, PS1: ps, PS2: ps, PS3: ps, PS4: ps };

    const ratingMax = MAX_RATING_VALUES[config?.moviePreferences.ratingSystem || "over5"];

    return (
        <>
            <ContextMenu open={openMenu} onOpenChange={setOpenMenu}>
                <ContextMenuTrigger>
                    <div className={`group ${layout === "poster" || layout === "compact" ? "flex flex-col" : ""} ${layout === "compact" ? "gap-2" : layout === "poster" ? "gap-3" : ""}`}>
                        {layout === "poster" || layout === "compact" ? (
                            <>
                                <Link to={`/games/${game.id}`} className={`relative aspect-2/3 w-full overflow-hidden border border-white/10 bg-white/4 transition duration-300 group-hover:-translate-y-1 group-hover:border-white/25 group-hover:shadow-cyan-950/30 ${layout === "compact" ? "rounded-lg shadow-md" : "rounded-xl shadow-xl shadow-black/30"}`}>
                                    {game.poster
                                        ? <img src={game.poster} className="h-full w-full object-cover" />
                                        : <PosterFallback iconSize={50} type="game" />
                                    }
                                    <div className="pointer-events-none absolute inset-0 bg-linear-to-t from-black/65 via-transparent to-white/4 opacity-80" />
                                    <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-linear-to-t from-black/45 to-transparent" />
                                    {game.platform && (
                                        <span className="absolute bottom-2 right-2 z-10">

                                            <span className="inline-flex items-center gap-1.5 rounded-md border px-1.5 py-1 text-[10px] font-medium border-white/15 bg-black/60 text-white/90 backdrop-blur-md">
                                                <img src={logos[game.platform.toUpperCase()] || pc} style={{ width: 13, height: 13 }} className="shrink-0 object-contain brightness-0 invert opacity-80" />{" "}
                                                {game.platform.toUpperCase()}
                                            </span>
                                        </span>
                                    )}
                                    {game.rating !== null && game.rating !== 0 && (
                                        <span className="absolute left-2 top-2 z-10 inline-flex h-6 items-center gap-1 rounded-md border border-amber-100/15 bg-black/55 px-1.5 text-[10px] font-medium tabular-nums text-amber-100/90 shadow-sm backdrop-blur-md">
                                            <Star size={11} fill="currentColor" />{calculateRating(game.rating, config?.gamePreferences.ratingSystem || "over5")}<span className="text-white/30">/{ratingMax}</span>
                                        </span>
                                    )}
                                    {game.trackingTarget && (game.platform === "PS1" || game.platform === "PS2" || game.platform === "PC") && (
                                        <div
                                            onClick={(event) => {
                                                event.preventDefault();
                                                event.stopPropagation();
                                                handlePlayGame();
                                            }}
                                            className={`absolute left-1/2 top-1/2 z-10 flex -translate-x-1/2 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-white/35 bg-white/20 text-white opacity-0 shadow-lg shadow-black/20 backdrop-blur-md transition-all hover:scale-95 hover:brightness-110 group-hover:opacity-100 ${layout === "compact" ? "size-10" : "size-14"}`}
                                        >
                                            <Play fill="currentColor" size={layout === "compact" ? 20 : 32} />
                                        </div>
                                    )}
                                </Link>
                                <div className={`flex min-w-0 flex-col ${layout === "compact" ? "gap-0.5 px-0.5" : "gap-1 px-0.5"}`}>
                                    <Link to={`/games/${game.id}`} className={`${layout === "compact" ? "text-xs" : "text-sm"} truncate font-medium tracking-tight text-white/90 transition hover:text-cyan-100`}>
                                        {game.title || game.folder || "Unknown"}
                                    </Link>
                                    <div className="flex justify-between items-center w-full">
                                        <div className="text-[11px] font-light tracking-wide text-white/40">
                                            {game.filesize ? prettyBytes(game.filesize) : "No files"}
                                        </div>
                                        <div className="text-[11px] font-light flex items-center tracking-wide text-white/40">
                                            <CalendarDays size={12} className="inline-block mr-1" />
                                            {game.releaseDate ? getYearFromDate(game.releaseDate) : "Unknown"}
                                        </div>
                                    </div>
                                </div>
                            </>
                        ) : layout === "list" ? (
                            <Link to={`/games/${game.id}`} className="flex min-h-32 items-center gap-5 rounded-2xl border border-white/8 bg-white/2.5 p-4 transition hover:border-white/15 hover:bg-white/4.5 sm:min-h-36 sm:gap-6 sm:p-5">
                                <div className="h-24 w-16 shrink-0 overflow-hidden rounded-lg border border-white/10 bg-white/5 sm:h-28 sm:w-19">
                                    {game.poster
                                        ? <img src={game.poster} className="h-full w-full object-cover" />
                                        : <PosterFallback iconSize={22} type="game" />
                                    }
                                </div>
                                <div className="min-w-0 flex-1">
                                    <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1">
                                        <div className="min-w-0 max-w-full truncate text-base font-medium tracking-tight text-white/90 transition hover:text-cyan-100 sm:text-lg">{game.title}</div>
                                        {game.rating !== null && game.rating !== 0 && (
                                            <span className="inline-flex h-6 shrink-0 items-center gap-1 rounded-md border border-amber-100/12 bg-amber-100/5 px-1.5 text-[10px] font-medium tabular-nums text-amber-100/80">
                                                <Star size={11} fill="currentColor" />{calculateRating(game.rating, config?.gamePreferences.ratingSystem || "over5")}<span className="text-white/30">/{ratingMax}</span>
                                            </span>
                                        )}
                                    </div>
                                    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-white/45">
                                        <span className="flex items-center gap-1.5">
                                            <File size={14} /> {game.filesize ? prettyBytes(game.filesize) : "No files"}
                                        </span>
                                        <span className="flex items-center gap-1.5">
                                            <CalendarDays size={14} /> {formatDate(game.releaseDate)}
                                        </span>
                                        <span className="flex items-center gap-1.5">
                                            <Gamepad2 size={14} />{game.platform ? game.platform.toUpperCase() : "Unknown"}
                                        </span>
                                    </div>
                                    <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-white/35">
                                        {game.overview || "Synopsis not found for this game."}
                                    </p>
                                </div>
                                {game.trackingTarget && (game.platform === "PS1" || game.platform === "PS2" || game.platform === "PC") &&
                                    <button className="flex size-10 cursor-pointer shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/5 text-white/65 transition hover:brightness-110 hover:border-cyan-100/25 hover:bg-cyan-100/10 hover:text-cyan-50"
                                        onClick={(event) => {
                                            event.preventDefault();
                                            event.stopPropagation();
                                            handlePlayGame();
                                        }}
                                    >
                                        <Play size={16} fill="currentColor" />
                                    </button>
                                }
                            </Link>
                        ) : (
                            <Link to={`/games/${game.id}`} className="flex flex-col rounded-2xl border border-white/8 bg-white/2.5 p-4 transition hover:border-white/15 hover:bg-white/4.5 sm:p-5">
                                <div className="flex flex-col gap-5 sm:flex-row">
                                    <div className="h-44 w-29 shrink-0 self-center overflow-hidden rounded-xl border border-white/10 bg-white/5 sm:self-start">
                                        {game.poster
                                            ? <img src={game.poster} className="h-full w-full object-cover" />
                                            : <PosterFallback iconSize={30} type="game" />
                                        }
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <div className="flex items-start justify-between gap-4">
                                            <div className="min-w-0">
                                                <div className="mb-2 text-[10px] font-medium uppercase tracking-[0.18em] text-cyan-100/45">
                                                    Game details
                                                </div>
                                                <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1">
                                                    <div className="min-w-0 max-w-full truncate text-lg font-medium tracking-tight text-white/90 sm:text-xl">
                                                        {game.title || game.folder || "Unknown"}
                                                    </div>
                                                    {game.rating !== null && game.rating !== 0 && (
                                                        <span className="inline-flex h-6 shrink-0 items-center gap-1 rounded-md border border-amber-100/12 bg-amber-100/5 px-1.5 text-[10px] font-medium tabular-nums text-amber-100/80">
                                                            <Star size={11} fill="currentColor" />{calculateRating(game.rating, config?.gamePreferences.ratingSystem || "over5")}<span className="text-white/30">/{ratingMax}</span>
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                            {game.trackingTarget && (game.platform === "PS1" || game.platform === "PS2" || game.platform === "PC") &&
                                                <button
                                                    className="flex cursor-pointer size-10 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/5 text-white/65 transition hover:brightness-110 hover:border-cyan-100/25 hover:bg-cyan-100/10 hover:text-cyan-50"
                                                    onClick={handlePlayGame}
                                                >
                                                    <Play size={16} fill="currentColor" />
                                                </button>
                                            }
                                        </div>
                                        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-white/40">
                                            {game.overview || "Synopsis not found for this game."}
                                        </p>
                                        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
                                            {[
                                                ["Filesize", game.filesize ? prettyBytes(game.filesize) : "No files"],
                                                ["Release date", formatDate(game.releaseDate)],
                                                ["Platform", game.platform ? game.platform.toUpperCase() : "Unknown"],
                                                ["Genre", genres.slice(0, 2).join(", ") || "Unknown"],
                                            ].map(([label, value]) => (
                                                <div key={label} className="rounded-xl border border-white/6 bg-black/15 px-3 py-2.5">
                                                    <div className="text-[10px] uppercase tracking-[0.12em] text-white/30">{label}</div>
                                                    <div className="mt-1 truncate text-xs text-white/70">{value}</div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            </Link>
                        )}
                    </div>
                </ContextMenuTrigger>
                <ContextMenuContent className="min-w-48 rounded-xl border-white/10 bg-black/70 p-1 text-white shadow-2xl backdrop-blur-xl">
                    {game.folder && (
                        <ContextMenuItem
                            className="rounded-lg px-2 py-1 text-sm font-light data-highlighted:bg-white/10 data-highlighted:text-white"
                            onClick={handleOpenGameFolder}
                        >
                            <FolderOpen size={14} /> Open folder
                        </ContextMenuItem>
                    )}
                    <ContextMenuItem
                        className="rounded-lg px-2 py-1 text-sm font-light data-highlighted:bg-white/10 data-highlighted:text-white"
                        onClick={handleAddGameFolder}
                    >
                        <FolderInput size={14} /> {game.folder ? "Change folder" : "Select folder"}
                    </ContextMenuItem>
                    <ContextMenuSeparator className="bg-white/10" />
                    <ContextMenuItem
                        className="rounded-lg px-2 py-1 text-sm font-light data-highlighted:bg-white/10 data-highlighted:text-white"
                        onClick={() => { onChangeGame(game); }}
                    >
                        <Gamepad2 size={14} /> Change game
                    </ContextMenuItem>
                    <ContextMenuItem
                        className="rounded-lg px-2 py-1 text-sm font-light data-highlighted:bg-white/10 data-highlighted:text-white"
                        onClick={() => setOpenPlatform(true)}
                    >
                        <Gamepad2 size={14} /> Change platform
                    </ContextMenuItem>
                    <ContextMenuItem
                        className="rounded-lg px-2 py-1 text-sm font-light data-highlighted:bg-white/10 data-highlighted:text-white"
                        onClick={() => { onChangePoster(game); }}
                    >
                        <Image size={14} /> Change game poster
                    </ContextMenuItem>
                    <ContextMenuSeparator className="bg-white/10" />
                    <ContextMenuItem
                        className="rounded-lg px-2 py-1 text-sm font-light text-red-400 data-highlighted:bg-red-500/15 data-highlighted:text-red-300"
                        onClick={handleRemoveGameEntry}
                    >
                        <Trash2 size={14} /> Remove entry
                    </ContextMenuItem>
                </ContextMenuContent>
            </ContextMenu>
            {openPlatform && (
                <GamePlatformModal
                    game={game}
                    open={openPlatform}
                    onOpenChange={setOpenPlatform}
                    onClose={() => setOpenPlatform(false)}
                />
            )}
            {deleteAlertProps.open && (
                <ConfirmationAlert
                    open={deleteAlertProps.open}
                    onOpenChange={deleteAlertProps.onOpenChange}
                    title="Delete this movie?"
                    description="This will remove this movie from your movie collection. Your files will not be deleted from your computer."
                    actionLabel="Delete"
                    destructive
                    onAction={deleteAlertProps.onAction}
                />
            )}
        </>
    )
}

export default GameCard

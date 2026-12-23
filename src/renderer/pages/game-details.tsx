import { useAppContext } from "#hooks/common/usePageContext";
import { Genre } from "#types/movies";
import { formatDate, safeParse, showToast } from "#utils/common";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { DownloadSource } from "../../main/types/common";
import { useAddGameFolder } from "#hooks/actions/games/useAddGameFolder";
import { useAskAlert } from "#hooks/common/useAskAlert";
import DOMPurify from "dompurify";
import { useDeleteLocalReview } from "#hooks/actions/history/useDeleteLocalReview";
import { useScrollToTop } from "#hooks/common/useScrollToTop";
import { ArrowLeft, ArrowUp, BuildingComplex, CalendarDays, ExternalLink, File, FilePlus2, FileText, Film, FolderOpen, Gamepad2, Image, Images, Link2, LoaderCircle, Pencil, Play, Star, Trash2, Clock, History, Timer, ChartNoAxesColumn, MessageSquare, Box, Monitor, HardDrive, RefreshCcw, Command, Network, Disc } from "lucide-react";
import { Button } from "#components/ui/button";
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuTrigger } from "#components/ui/context-menu";
import PosterFallback from "#components/fallbacks/poster-fallback";
import { calculateRating } from "#utils/details";
import SourcesListModal from "#components/modals/sources-list";
import LocalReviewModal from "#components/modals/local-review";
import GamePosterSelectionModal from "#components/modals/games/poster-selection";
import { useGetGameDetails } from "#hooks/services/games/useGetGameDetails";
import GameBackgroundSelectionModal from "#components/modals/games/background-selection";
import prettyBytes from "pretty-bytes";
import { Review } from "#types/history";
import { useGetGameFiles } from "#hooks/services/games/useGetGameFiles";
import GameFileCard from "#components/game/game-file-card";
import ArchivePasswordModal from "#components/modals/games/archive-password";
import type { GameFile } from "../../main/types/game";
import { Download } from "lucide-react";
import { getActions, getGameFileKind } from "#utils/game-file";
import { GameArchive, GameArchivePasswordRequest } from "#types/game";
import { useQueryClient } from "@tanstack/react-query";
import { copyAndWait, extractAndWait } from "#utils/archive";
import { GameTrackingModal } from "#components/modals/games/game-tracking";

function formatGameMinutes(minutes: number | null | undefined): string {
    if (minutes == null || !Number.isFinite(minutes)) return "Unknown";
    const rounded = Math.max(0, Math.floor(minutes));
    const hours = Math.floor(rounded / 60);
    const rest = rounded % 60;
    return hours ? `${hours} h${rest ? ` ${rest} m` : ""}` : `${rest} m`;
}

export default function GameDetailsPage() {
    const { config } = useAppContext();
    const queryClient = useQueryClient();

    const { gameId } = useParams();
    const [searchParams] = useSearchParams();

    const { data: gameDetails, isLoading, error } = useGetGameDetails(gameId ? parseInt(gameId) : 0);

    const game = gameDetails?.game;
    const [openGameSetup, setOpenGameSetup] = useState(false);

    const { genres, developers, torrents, links } = useMemo(() => {
        const genres = safeParse<Genre[]>(game?.genres, []);
        const developers = safeParse<string[]>(game?.developers, []);

        const sources = safeParse<DownloadSource[]>(game?.sources, []);
        const torrents = sources.filter((source) => source.type === "torrent");
        const links = sources.filter((source) => source.type === "link");

        return { genres, developers, torrents, links };
    }, [game]);

    const [playingGame, setPlayingGame] = useState<boolean>(false);
    const [launchingGame, setLaunchingGame] = useState<boolean>(false);

    const [shouldPlay, setShouldPlay] = useState<boolean>(searchParams.get("play") === "true");

    const handleLaunchGame = async () => {
        if (!game || !game.platform || !game.trackingTarget || playingGame) return;

        setLaunchingGame(true);

        try {
            const result = await window.electron.launchGame(game.id);

            if (!result.success) throw new Error(result.message || "Could not launch game.");

            setLaunchingGame(false);
        } catch (error) {
            setLaunchingGame(false);
            showToast({
                title: "Error launching game",
                message: error instanceof Error ? error.message : "An unexpected error occurred",
                type: "error",
            });
        }
    };

    useEffect(() => {
        if (!shouldPlay || !game) return;
        setShouldPlay(false);
        if (game.platform && game.trackingTarget) handleLaunchGame();
    }, [shouldPlay, game]);

    const handleOpenFolder = async () => {
        if (!game || !game.folder) return;
        const result = await window.electron.openFolder("games", game.folder, (game.root || undefined));
        if (!result.success) showToast({
            title: "Error opening folder",
            message: result.message,
            type: "error",
        });
    };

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
    };

    const reviewButtonRef = useRef<HTMLButtonElement>(null);

    const [openLocalReview, setOpenLocalReview] = useState(false);

    const [selectedReview, setSelectedReview] = useState<Review | undefined>(undefined);

    const handleEditReview = (review: Review) => {
        setSelectedReview(review);
        setOpenLocalReview(true);
    };

    const { ask: confirmAsk, alertProps: deleteAlertProps } = useAskAlert("confirm");

    const deleteReview = useDeleteLocalReview();

    const handleDeleteReview = async (review: Review) => {
        if (!review) return;
        const confirmAnswer = await confirmAsk();
        if (confirmAnswer !== "confirm") return;
        try {
            const result = await deleteReview.mutateAsync({ type: "game", review });
            showToast({
                title: "Review deleted",
                message: result.message,
                type: result.success ? "success" : "error",
            });
        } catch (error) {
            showToast({
                title: "Could not delete review",
                message: error instanceof Error ? error.message : "An unexpected error occurred",
                type: "error",
            });
        }
    };

    const [openBackdropMenu, setOpenBackdropMenu] = useState(false);
    const [openPosterMenu, setOpenPosterMenu] = useState(false);

    useEffect(() => {
        const handleScroll = () => {
            setOpenBackdropMenu(false);
            setOpenPosterMenu(false);
        };
        window.addEventListener("scroll", handleScroll, true);
        return () => window.removeEventListener("scroll", handleScroll, true);
    }, []);

    const [openPosterSelection, setOpenPosterSelection] = useState(false);
    const [openBackgroundSelection, setOpenBackgroundSelection] = useState(false);

    const [currentDirectory, setCurrentDirectory] = useState("");

    const { data: gameFiles, isLoading: isLoadingFiles, error: filesError, refetch: refetchFiles } = useGetGameFiles(gameId ? parseInt(gameId) : 0, currentDirectory);

    const [currentArchive, setCurrentArchive] = useState<GameArchive | null>(null);
    const [passwordRequest, setPasswordRequest] = useState<GameArchivePasswordRequest | null>(null);

    const loadArchive = async (path: string, innerPath = "", password?: string): Promise<void> => {
        if (!gameId) return;
        try {
            const result = await window.electron.listGameArchive(parseInt(gameId), path, innerPath, password);
            if (result.status === "password") {
                setPasswordRequest({
                    message: result.message!,
                    retry: (value) => loadArchive(path, innerPath, value)
                });
            } else if (result.status === "error") {
                showToast({
                    title: "File action failed",
                    message: result.message,
                    type: "error"
                });
            } else {
                setCurrentArchive({
                    path: path,
                    innerPath: innerPath,
                    password,
                    files: result.files!
                });
            }
        } catch (error) {
            showToast({
                title: "File action failed",
                message: error instanceof Error ? error.message : "Could not read archive.",
                type: "error"
            });
        }
    };

    const extractArchive = async (archive: string, password?: string): Promise<void> => {
        if (!game || !game.folder || !game.root) return;
        try {
            const result = await window.electron.extractGameArchive(Number(gameId), archive, "", password);

            if (result.status === "password") {
                setPasswordRequest({ message: result.message!, retry: (value) => extractArchive(archive, value) });
            } else if (result.status === "error") {
                showToast({ title: "File action failed", message: result.message, type: "error" });
            } else {
                showToast({ title: "Extraction started", message: "You can keep using the app.", type: "success" });
                setCurrentArchive((current) => current?.path === archive ? null : current);
            }
        } catch (error) {
            showToast({ title: "File action failed", message: error instanceof Error ? error.message : "Could not extract archive.", type: "error" });
        }
    };

    const extractEntry = async (file: GameFile, destination?: string, password?: string): Promise<void> => {
        if (!file.archivePath || !gameId) return;
        try {
            const folder = destination || await window.electron.selectDirectory();
            if (!folder) return;
            const result = await extractAndWait(Number(gameId), file.archivePath, password, file.path);
            if (result.status === "password") {
                setPasswordRequest({ message: result.message || "Password required.", retry: (value) => extractEntry(file, folder, value) });
                return;
            }
            if (result.status !== "ok" || !result.path) throw new Error(result.message || "Could not extract entry.");
            const copied = await copyAndWait(Number(gameId), result.path, folder);
            if (copied.status !== "ok") {
                showToast({ title: "Could not copy target", message: copied.message, type: "error" });
            } else {
                showToast({ title: "Target copied", message: "Target copied successfully.", type: "success" });
            }
        } catch (error) {
            showToast({ title: "Extraction failed", message: error instanceof Error ? error.message : "Could not extract entry.", type: "error" });
        }
    };

    const openGameFile = async (file: GameFile): Promise<void> => {
        if (!game || !game.folder || !game.root) return;
        if (file.archivePath) {
            await extractEntry(file, undefined, currentArchive?.password);
            return;
        }

        const kind = getGameFileKind(file);

        if (kind === "directory") {
            if (currentArchive) await loadArchive(currentArchive.path, file.path, currentArchive.password);
            else setCurrentDirectory([currentDirectory, file.name].filter(Boolean).join("/"));
            return;
        }

        if (kind === "archive" && !currentArchive) {
            if (file.warning) {
                showToast({
                    title: "File action failed",
                    message: file.warning,
                    type: "error"
                });
                return;
            }
            await loadArchive(file.path);
            return;
        }

        try {
            const result = await window.electron.openLocalFile("games", game.folder, file.path, game.root);
            if (!result.success) {
                showToast({
                    title: "File action failed",
                    message: result.message || "Could not open file.",
                    type: "error"
                });
            }
        } catch (error) {
            showToast({
                title: "File action failed",
                message: error instanceof Error ? error.message : "Could not open file.",
                type: "error"
            });
        }
    };

    const fileTarget = useMemo((): GameFile | null => {
        if (!game?.target) return null;
        try {
            const parsed = JSON.parse(game.target) as GameFile;
            return parsed && typeof parsed.path === "string" ? parsed : null;
        } catch { return null; }
    }, [game?.target]);


    const platform = (game?.platform || "PC").toLowerCase();
    const actions = fileTarget ? getActions(platform, getGameFileKind(fileTarget)) : [];

    const selectTarget = async (file: GameFile) => {
        if (!gameId) return;
        try {
            const result = await window.electron.setGameTarget(Number(gameId), file);
            if (!result.success) throw new Error(result.message || "Could not save target.");
            await queryClient.invalidateQueries({ queryKey: ["gameDetails", Number(gameId)] });
        } catch (error) {
            showToast({ title: "Could not save target", message: error instanceof Error ? error.message : "Could not save target.", type: "error" });
        }
    };

    const copyTarget = async (target: GameFile, destination: string, password = target.archivePath === currentArchive?.path ? currentArchive?.password : undefined): Promise<void> => {
        try {
            let source = target.path;
            if (target.archivePath) {
                const result = await extractAndWait(Number(gameId), target.archivePath, password, target.path);

                if (result.status === "password") {
                    setPasswordRequest({ message: result.message!, retry: (value) => copyTarget(target, destination, value) });
                    return;
                }

                if (result.status === "error") {
                    showToast({
                        title: "Could not extract archive",
                        message: result.message || "Could not extract archive.",
                        type: "error"
                    });
                    return;
                }
                source = result.path!;
            }

            const result = await copyAndWait(Number(gameId), source, destination);

            if (result.status === "error") {
                showToast({
                    title: "Could not copy target",
                    message: result.message,
                    type: "error"
                });
            } else {
                showToast({
                    title: "Target copied",
                    message: "Target copied successfully.",
                    type: "success"
                });
            }
        } catch (error) {
            showToast({
                title: "Could not copy target",
                message: error instanceof Error ? error.message : "Could not copy target.",
                type: "error"
            });
        }
    };

    const runTargetAction = async (label: string) => {
        if (!fileTarget || !game || !game.folder || !game.root) return;
        try {
            if (label === "Open location") {
                const location = fileTarget.path.replace(/[^\\/]+$/, "");
                await window.electron.openFolder("games", location);
            } else if (label === "Open archive") {
                await window.electron.openLocalFile("games", game.folder, fileTarget.archivePath!);
            } else if (label === "Open folder") {
                await window.electron.openFolder("games", fileTarget.path);
            } else if (label === "Extract entry") {
                await extractEntry(fileTarget, undefined, currentArchive?.password);
            } else if (label === "Extract archive") {
                await extractArchive(fileTarget.path, currentArchive?.password);
            } else if (label === "Mount disc image" || label === "Run executable") {
                await window.electron.openLocalFile("games", game.folder, fileTarget.path);
            } else if (label.startsWith("Copy")) {
                let destination: string | undefined;
                if (label.endsWith("games folder")) {
                    destination = config.gamePreferences.installedGamesFolder;
                } else if (label.endsWith("emulator folder")) {
                    destination = game.platform! === "ps2" ? config.gamePreferences.ps2IsoFolder : undefined;
                } else if (label.endsWith("USB")) {
                    const drives = await window.electron.listUsbDrives();
                    if (!drives.length) { showToast({ title: "No USB drive found", message: "Connect a USB drive and try again.", type: "error" }); return; }
                    destination = drives.length === 1 ? drives[0].path : await window.electron.selectDirectory();
                } else {
                    destination = await window.electron.selectDirectory();
                }
                if (!destination) return;
                await copyTarget(fileTarget, destination);
            }
        } catch (error) {
            showToast({ title: "File action failed", message: error instanceof Error ? error.message : "Could not complete action.", type: "error" });
        }
    };

    const [openSourcesList, setOpenSourcesList] = useState(false);

    const navigate = useNavigate();

    const handleOpenSimilarGame = async (url: string, libraryId: number | null) => {
        if (libraryId) {
            navigate(`/games/${libraryId}`);
        } else {
            const result = await window.electron.openExternalLink(url);
            if (!result.success) showToast({ title: "Could not open game", message: result.message, type: "error" });
        }
    };

    const scrollRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        scrollRef.current?.scrollTo({ top: 0, behavior: "auto" });
        window.scrollTo({ top: 0, behavior: "auto" });
    }, [gameId, isLoading]);

    const { handleScrollToTop } = useScrollToTop(scrollRef);

    if (isLoading) {
        return (
            <div className="flex h-full w-full flex-col items-center justify-center gap-3 text-white/55">
                <LoaderCircle size={26} className="animate-spin text-cyan-100/70" />
                <span className="text-xs tracking-wide">Loading…</span>
            </div>
        )
    }

    if (error || !game) {
        return (
            <div className="mx-auto flex h-full w-full max-w-375 flex-col items-center justify-center gap-4 p-6 text-center">
                <div className="flex size-14 items-center justify-center rounded-2xl border border-white/10 bg-white/5 text-white/45">
                    <Gamepad2 size={24} />
                </div>
                <div>
                    <h1 className="text-lg font-medium text-white/85">
                        Game not found
                    </h1>
                    <p className="mt-1 text-sm text-white/40">
                        This title is not available in your library.
                    </p>
                </div>
                <Link to="/">
                    <Button
                        variant="ghost"
                        className="rounded-xl border border-white/10 bg-white/5 text-white/70 hover:bg-white/10 hover:text-white">
                        <ArrowLeft /> Back to library
                    </Button>
                </Link>
            </div>
        );
    }

    return (
        <div ref={scrollRef} className="soft-scrollbar mx-auto h-full w-full max-w-[1800px] overflow-y-auto p-4 text-white md:p-7">
            <ContextMenu open={openBackdropMenu} onOpenChange={setOpenBackdropMenu}>
                <ContextMenuTrigger className="relative isolate min-h-140 shrink-0 overflow-hidden rounded-3xl border border-white/10 bg-zinc-950 shadow-2xl md:min-h-155">
                    {game.backdrop
                        ? <img src={game.backdrop} className="absolute inset-0 -z-20 h-full w-full object-cover opacity-60" />
                        : <div className="absolute inset-0 -z-20 flex items-center justify-center bg-zinc-950/80" />
                    }
                    <div className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,rgba(9,9,11,0.96)_0%,rgba(9,9,11,0.78)_55%,rgba(9,9,11,0.42)_100%),linear-gradient(0deg,rgba(9,9,11,0.96)_0%,transparent_65%)]" />
                    <div className="relative flex justify-between min-h-140 flex-col md:min-h-155">
                        <nav className="flex items-center justify-between p-5 md:px-8 md:pt-7">
                            <Link to="/games" className="inline-flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-white/60 transition hover:bg-white/8 hover:text-white">
                                <ArrowLeft size={16} /> Library
                            </Link>
                            <span className="flex items-center gap-2 text-[10px] font-medium uppercase tracking-[0.2em] text-white/35">
                                <Gamepad2 size={14} /> FRAME / GAMES
                            </span>
                        </nav>
                        <div className="grid items-start grid-cols-12 gap-8 px-5 pb-8 pt-10 md:gap-10 md:px-10 md:pb-12">
                            <ContextMenu open={openPosterMenu} onOpenChange={setOpenPosterMenu}>
                                <ContextMenuTrigger className="col-span-3 overflow-hidden rounded-2xl border border-white/15 bg-white/5 shadow-2xl shadow-black/50 w-full">
                                    <div >
                                        <div className="aspect-2/3">
                                            {game.poster
                                                ? <img src={game.poster} className="h-full w-full object-cover" />
                                                : <PosterFallback iconSize={42} type="game" />
                                            }
                                        </div>
                                    </div>
                                </ContextMenuTrigger>
                                <ContextMenuContent className="min-w-48 rounded-xl border-white/10 bg-black/70 p-1 text-white shadow-2xl backdrop-blur-xl">
                                    <ContextMenuItem
                                        className="rounded-lg px-2 py-1 text-sm font-light data-highlighted:bg-white/10 data-highlighted:text-white"
                                        onClick={() => setOpenPosterSelection(true)}
                                    >
                                        <Image size={14} /> Change game poster
                                    </ContextMenuItem>
                                </ContextMenuContent>
                            </ContextMenu>
                            <div className="min-w-0 col-span-9">
                                <div className="mb-3 flex flex-wrap gap-2">
                                    {genres.map((genre, index) => (
                                        <span key={index} className="rounded-full border border-white/12 bg-white/5 px-3 py-1 text-[11px] text-white/55">
                                            {genre.name}
                                        </span>
                                    ))}
                                </div>
                                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-2">
                                    <h1 className="max-w-4xl text-4xl font-light leading-tight tracking-tight text-white md:text-6xl">
                                        {game.title || game.folder || "Unknown title"}
                                    </h1>
                                </div>
                                <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-white/50">
                                    <span className="flex items-center gap-1.5">
                                        <CalendarDays size={14} /> {game.releaseDate ? formatDate(game.releaseDate) : "Unknown"}
                                    </span>
                                    <span className="flex items-center gap-1.5">
                                        <File size={14} /> {game.filesize ? `${prettyBytes(game.filesize)}` : "Unknown"}
                                    </span>
                                    <span className="flex items-center gap-1.5">
                                        <Gamepad2 size={14} /> {game.platform || "Unknown"}
                                    </span>
                                    <span className="flex items-center gap-1.5">
                                        <BuildingComplex size={14} /> {developers.length ? developers.join(", ") : "Unknown"}
                                    </span>
                                </div>
                                <p className="mt-6 max-w-3xl text-sm leading-7 text-white/65 md:text-base">{game.overview || "No overview available"}</p>
                                <div className="mt-7 flex flex-wrap gap-3">
                                    <Button
                                        className={`h-11 gap-2 rounded-xl px-5 text-zinc-950 cursor-pointer bg-cyan-100 hover:bg-cyan-50 hover:text-zinc-950`}
                                        disabled={!game.trackingTarget || playingGame || launchingGame || game.platform === "PS3" || game.platform === "PS4"}
                                        onClick={handleLaunchGame}
                                    >
                                        <Play size={16} fill="currentColor" /> {playingGame
                                            ? "Playing..."
                                            : launchingGame
                                                ? "Launching..."
                                                : (game.platform === "PS1" || game.platform === "PS2") && game.trackingTarget
                                                    ? "Launch emulator"
                                                    : game.platform === "PC" && game.trackingTarget
                                                        ? "Launch game"
                                                        : "No executable"
                                        }
                                    </Button>
                                    {game.folder ? (
                                        <Button
                                            onClick={handleOpenFolder}
                                            variant="ghost"
                                            className="h-11 cursor-pointer gap-2 rounded-xl border border-white/15 bg-white/5 px-4 text-white/75 hover:bg-white/10 hover:text-white"
                                        >
                                            <FolderOpen size={16} />Open folder
                                        </Button>
                                    ) : (
                                        <Button
                                            onClick={handleAddGameFolder}
                                            variant="ghost"
                                            className="h-11 cursor-pointer gap-2 rounded-xl border border-white/15 bg-white/5 px-4 text-white/75 hover:bg-white/10 hover:text-white"
                                        >
                                            <FolderOpen size={16} />Select folder
                                        </Button>
                                    )}
                                    <div className="flex h-11 items-center overflow-hidden rounded-xl border border-emerald-200/15 bg-emerald-300/5">
                                        {game?.rating ? (
                                            <div className="flex h-full items-center gap-2 border-r border-emerald-200/10 px-3">
                                                <Star size={14} fill="currentColor" className="text-amber-100/80" />
                                                <span className="text-sm font-medium tabular-nums text-white/80">{calculateRating(game.rating, config?.gamePreferences.ratingSystem || "over5")}</span>
                                                <span className="text-[9px] uppercase tracking-[0.12em] text-white/35">Your rating</span>
                                            </div>
                                        ) : (
                                            <div className="flex h-full items-center gap-2 border-r border-emerald-200/10 px-3">
                                                <Star size={14} className="text-white/35" />
                                                <span className="text-xs font-medium text-white/45">Not rated</span>
                                            </div>
                                        )}
                                        <Button
                                            ref={reviewButtonRef}
                                            onClick={() => setOpenLocalReview(true)}
                                            variant="ghost"
                                            className="h-full cursor-pointer justify-between gap-2 rounded-none px-3 text-xs text-emerald-100/75 hover:bg-emerald-300/10 hover:text-emerald-50"
                                        >
                                            Add review <FilePlus2 size={13} />
                                        </Button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </ContextMenuTrigger>
                <ContextMenuContent className="min-w-48 rounded-xl border-white/10 bg-black/70 p-1 text-white shadow-2xl backdrop-blur-xl">
                    <ContextMenuItem
                        className="rounded-lg px-2 py-1 text-sm font-light data-highlighted:bg-white/10 data-highlighted:text-white"
                        onClick={() => setOpenBackgroundSelection(true)}
                    >
                        <Image size={14} /> Change background image
                    </ContextMenuItem>
                </ContextMenuContent>
            </ContextMenu>
            <div className="grid items-stretch gap-6 py-6 lg:grid-cols-[minmax(0,1fr)_320px]">
                <section className="flex min-w-0 flex-col rounded-2xl border border-white/8 bg-linear-to-br from-white/4.5 to-black/20 p-5 shadow-xl md:p-6">
                    <div className="mb-4 flex items-center justify-between gap-3 border-b border-white/8 pb-4">
                        <div>
                            <h2 className="flex items-center gap-2 text-sm font-medium uppercase tracking-[.15em] text-white/70">
                                <HardDrive size={15} className="text-cyan-100/70" />File list
                            </h2>
                            {(currentArchive || currentDirectory)
                                ? <p className="mt-1 break-all text-xs text-white/50">{currentArchive ? `${currentArchive.path.split(/[\\/]/).pop()}${currentArchive.innerPath ? "/" + currentArchive.innerPath : ""}` : currentDirectory}</p>
                                : <p className="mt-1 break-all text-xs text-white/50">Root folder</p>}
                            {(currentArchive?.files ?? gameFiles)
                                ? <p className="mt-1 text-[11px] text-white/35">{(currentArchive?.files ?? gameFiles)?.length} items</p>
                                : <p className="mt-1 text-[11px] text-white/35">No files found in the game folder</p>
                            }
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                            {(currentArchive || currentDirectory) && (
                                <Button variant="ghost" size="sm" className="gap-1.5 rounded-lg border border-white/10 bg-white/5 text-xs text-white/65 hover:bg-white/10 hover:text-white"
                                    onClick={() => {
                                        if (currentArchive) {
                                            if (currentArchive.innerPath) loadArchive(currentArchive.path, currentArchive.innerPath.split("/").slice(0, -1).join("/"), currentArchive.password);
                                            else setCurrentArchive(null);
                                        } else {
                                            setCurrentDirectory(currentDirectory.split("/").slice(0, -1).join("/"));
                                        }
                                    }}>
                                    <ArrowLeft size={13} /> Back
                                </Button>
                            )}
                            {currentArchive ? (
                                <Button
                                    variant="ghost" size="sm"
                                    className="gap-1.5 rounded-lg border border-cyan-100/15 bg-cyan-100/5 text-xs text-cyan-100/80 hover:bg-cyan-100/10 hover:text-cyan-50"
                                    onClick={() => extractArchive(currentArchive.path, currentArchive.password)}
                                >
                                    <Download size={13} /> Extract
                                </Button>
                            ) : (
                                <Button
                                    variant="ghost" size="sm"
                                    disabled={isLoadingFiles}
                                    onClick={() => refetchFiles()}
                                    className="gap-1.5 rounded-lg border border-white/10 bg-white/5 text-xs text-white/65 hover:bg-white/10 hover:text-white"
                                >
                                    <RefreshCcw size={13} /> Update
                                </Button>
                            )}
                        </div>
                    </div>
                    <div className="relative min-h-0 flex-1">
                        <div className="soft-scrollbar max-h-170 space-y-2 overflow-y-auto pr-1 lg:absolute lg:inset-0 lg:max-h-none">
                            {(currentArchive?.files ?? gameFiles)?.map((file) => (
                                <GameFileCard
                                    key={file.path}
                                    file={file}
                                    isTarget={fileTarget?.path === file.path && fileTarget?.archivePath === file.archivePath}
                                    onOpen={(item) => openGameFile(item)}
                                    onBrowse={(item) => {
                                        if (item.archivePath) loadArchive(item.archivePath, item.path, currentArchive?.password);
                                    }}
                                    onReveal={(item) => {
                                        const path = item.isDirectory ? item.path : item.path.replace(/[\\/][^\\/]+$/, "");
                                        window.electron.openFolder("games", path, game.root || undefined).then((result) => {
                                            if (!result.success) showToast({ title: "File action failed", message: result.message, type: "error" });
                                        }).catch((error) => {
                                            showToast({ title: "File action failed", message: error instanceof Error ? error.message : "Could not show file.", type: "error" });
                                        });
                                    }}
                                    onExtract={(item) => {
                                        if (item.archivePath) extractEntry(item, undefined, currentArchive?.password);
                                        else extractArchive(item.path, currentArchive?.password);
                                    }}
                                    onTarget={(item) => void selectTarget(item)} />
                            ))}
                            {!currentArchive && isLoadingFiles && (
                                <div className="flex items-center justify-center gap-2 py-8 text-xs text-white/45">
                                    <LoaderCircle size={16} className="animate-spin" /> Loading files…
                                </div>
                            )}
                            {!currentArchive && filesError && (
                                <p className="py-6 text-center text-xs text-white/45">Could not load files.</p>
                            )}
                            {!isLoadingFiles && !(currentArchive?.files ?? gameFiles)?.length && !filesError && (
                                <p className="py-6 text-center text-xs text-white/45">No files in this folder.</p>
                            )}
                        </div>
                    </div>
                </section>
                <aside className="min-w-0 rounded-2xl border border-white/8 bg-linear-to-br from-white/4.5 to-black/20 p-5">
                    <h2 className="mb-3 flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-white/55">
                        <Monitor size={14} className="text-cyan-100/70" /> Game setup
                    </h2>
                    {(!game.platform || game.platform.toLowerCase() === "pc") && (
                        <>
                            <div className="mb-2 rounded-xl border border-white/8 bg-white/3 p-3">
                                <div className="flex min-w-0 items-center gap-3">
                                    <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-cyan-100/10 bg-cyan-100/5 text-cyan-100/65">
                                        <FolderOpen size={15} />
                                    </span>
                                    <span className="min-w-0">
                                        <span className="block text-[9px] uppercase tracking-wider text-white/35">Games folder</span>
                                        <span className="mt-1 block truncate text-xs text-white/75" title={config.gamePreferences?.installedGamesFolder || "Not set"}>
                                            {config.gamePreferences?.installedGamesFolder || "Not set"}
                                        </span>
                                    </span>
                                </div>
                            </div>
                            <div className="mb-2 rounded-xl border border-white/8 bg-white/3 p-3">
                                <div className="flex min-w-0 items-center gap-3">
                                    <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-cyan-100/10 bg-cyan-100/5 text-cyan-100/65">
                                        <Box size={15} />
                                    </span>
                                    <span className="min-w-0">
                                        <span className="block text-[9px] uppercase tracking-wider text-white/35">{game.trackingTitle || "Executable"}</span>
                                        <span className="mt-1 block truncate text-xs text-white/75" title={game.trackingTarget || "Not set"}>
                                            {game.trackingTarget || "Not set"}
                                        </span>
                                    </span>
                                </div>
                            </div>
                            <Button
                                variant="ghost"
                                onClick={() => setOpenGameSetup(true)}
                                className="h-8 w-full justify-center gap-1.5 rounded-lg border border-white/8 px-2 text-[11px] text-white/50"
                            >
                                <Box size={13} />Choose game executable
                            </Button>
                        </>
                    )}
                    {(game.platform?.toLowerCase() === "ps4" || game.platform?.toLowerCase() === "ps3") && (
                        <>
                            <div className="mb-2 rounded-xl border border-white/8 bg-white/3 p-3">
                                <div className="flex min-w-0 items-center gap-3">
                                    <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-cyan-100/10 bg-cyan-100/5 text-cyan-100/65">
                                        <Network size={15} />
                                    </span>
                                    <span className="min-w-0">
                                        <span className="block text-[9px] uppercase tracking-wider text-white/35">Console IP address</span>
                                        <span
                                            className="mt-1 block truncate text-xs text-white/75"
                                            title={game.platform?.toLowerCase() === "ps4"
                                                ? config.gamePreferences?.ps4Address || "Not set"
                                                : game.platform?.toLowerCase() === "ps3"
                                                    ? config.gamePreferences.ps3Address || "Not set"
                                                    : ""
                                            }
                                        >
                                            {game.platform?.toLowerCase() === "ps4"
                                                ? config.gamePreferences?.ps4Address || "Not set"
                                                : game.platform?.toLowerCase() === "ps3"
                                                    ? config.gamePreferences?.ps3Address || "Not set"
                                                    : ""
                                            }
                                        </span>
                                    </span>
                                </div>
                            </div>
                            <div className="mb-2 rounded-xl border border-white/8 bg-white/3 p-3">
                                <div className="flex min-w-0 items-center gap-3">
                                    <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-cyan-100/10 bg-cyan-100/5 text-cyan-100/65">
                                        <Gamepad2 size={15} />
                                    </span>
                                    <span className="min-w-0">
                                        <span className="block text-[9px] uppercase tracking-wider text-white/35">{game.trackingTitle || "Game title and code"}</span>
                                        <span className="mt-1 block truncate text-xs text-white/75" title={game.trackingTarget || "Not set"}>
                                            {game.trackingTarget || "Not set"}
                                        </span>
                                    </span>
                                </div>
                            </div>
                            <Button
                                variant="ghost"
                                onClick={() => setOpenGameSetup(true)}
                                className="h-8 w-full justify-center gap-1.5 rounded-lg border border-white/8 px-2 text-[11px] text-white/50"
                            >
                                <Gamepad2 size={13} />Change game's name and code
                            </Button>
                        </>
                    )}
                    {(game.platform?.toLowerCase() === "ps1" || game.platform?.toLowerCase() === "ps2") && (
                        <>
                            <div className="mb-2 rounded-xl border border-white/8 bg-white/3 p-3">
                                <div className="flex min-w-0 items-center gap-3">
                                    <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-cyan-100/10 bg-cyan-100/5 text-cyan-100/65">
                                        <Gamepad2 size={15} />
                                    </span>
                                    <span className="min-w-0">
                                        <span className="block text-[9px] uppercase tracking-wider text-white/35">Emulator path</span>
                                        <span
                                            className="mt-1 block truncate text-xs text-white/75"
                                            title={game.platform?.toLowerCase() === "ps2"
                                                ? config.gamePreferences?.ps2EmuPath || "Not set"
                                                : ""
                                            }
                                        >
                                            {game.platform?.toLowerCase() === "ps2"
                                                ? config.gamePreferences?.ps2EmuPath || "Not set"
                                                : ""
                                            }
                                        </span>
                                    </span>
                                </div>
                            </div>
                            <div className="mb-2 rounded-xl border border-white/8 bg-white/3 p-3">
                                <div className="flex min-w-0 items-center gap-3">
                                    <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-cyan-100/10 bg-cyan-100/5 text-cyan-100/65">
                                        <Disc size={15} />
                                    </span>
                                    <span className="min-w-0">
                                        <span className="block text-[9px] uppercase tracking-wider text-white/35">{game.trackingTitle || "Game's ISO/ROM"}</span>
                                        <span className="mt-1 block truncate text-xs text-white/75" title={game.trackingTarget || "Not set"}>
                                            {game.trackingTarget || "Not set"}
                                        </span>
                                    </span>
                                </div>
                            </div>
                            <Button
                                variant="ghost"
                                onClick={() => setOpenGameSetup(true)}
                                className="h-8 w-full justify-center gap-1.5 rounded-lg border border-white/8 px-2 text-[11px] text-white/50"
                            >
                                <Disc size={13} /> Select game's ISO/ROM
                            </Button>
                        </>
                    )}
                    <div className="mt-4">
                        <div className="mt-4 border-t border-white/8 pt-3">
                            <h2 className="mb-3 flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-white/55">
                                <Command size={14} className="text-cyan-100/70" /> Actions
                            </h2>
                            {fileTarget && (
                                <p className="mb-2 truncate text-xs text-cyan-100/70" title={fileTarget.name}>Target · {fileTarget.name}</p>
                            )}
                            <div className="grid gap-2">
                                {actions.map(([ActionIcon, label]) => (
                                    <Button
                                        key={label} variant="ghost" size="sm"
                                        disabled={!fileTarget}
                                        onClick={() => void runTargetAction(label)}
                                        className="h-9 justify-start gap-2 rounded-lg border border-cyan-100/15 bg-cyan-100/5 text-xs text-cyan-100/80 hover:bg-cyan-100/10 hover:text-cyan-50"
                                    >
                                        <ActionIcon size={14} /> {label}
                                    </Button>
                                ))}
                            </div>
                        </div>
                    </div>
                    <div className="mt-4 border-t border-white/8 pt-4">
                        <h3 className="mb-3 flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-white/55">
                            <Link2 size={13} className="text-cyan-100/70" />Source list
                        </h3>
                        <div className="mb-2 flex flex-col gap-2">
                            <div className="flex min-w-0 items-center gap-2 rounded-xl border border-cyan-100/10 bg-cyan-100/[0.035] p-2.5">
                                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-cyan-100/10 bg-cyan-100/5 text-cyan-100/65">
                                    <Link2 size={14} />
                                </span>
                                <span className="min-w-0">
                                    <span className="block truncate text-[9px] uppercase tracking-wider text-white/35">Links</span>
                                    <span className="mt-1 block truncate text-xs text-white/75">
                                        {links.length > 0 ? `${links.length} ${links.length === 1 ? 'link' : 'links'} available` : "No links available"}
                                    </span>
                                </span>
                            </div>
                            <div className="flex min-w-0 items-center gap-2 rounded-xl border border-violet-100/10 bg-violet-100/[0.035] p-2.5">
                                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-violet-100/10 bg-violet-100/5 text-violet-100/65">
                                    <FileText size={14} />
                                </span>
                                <span className="min-w-0">
                                    <span className="block truncate text-[9px] uppercase tracking-wider text-white/35">Torrents</span>
                                    <span className="mt-1 block truncate text-xs text-white/75">
                                        {torrents.length > 0 ? `${torrents.length} ${torrents.length === 1 ? 'torrent' : 'torrents'} available` : "No torrents available"}
                                    </span>
                                </span>
                            </div>
                        </div>
                        <Button
                            variant="ghost"
                            onClick={() => setOpenSourcesList(true)}
                            className="h-8 w-full justify-center gap-1.5 rounded-lg border border-white/8 px-2 text-[11px] text-white/50"
                        >
                            <Link2 size={13} />Manage sources list
                        </Button>
                    </div>
                </aside>
            </div>
            <section className="mb-6 rounded-2xl border border-white/8 bg-black/20 p-5 md:p-7">
                <div className="mb-4">
                    <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-[0.18em] text-white/40"><Timer size={14} /> Playtime</div>
                    <h2 className="mt-1 text-lg font-light text-white/85">Time to beat</h2>
                </div>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                    {[
                        [Clock, "Main story", formatGameMinutes(gameDetails?.timeToBeat?.hastily == null ? null : gameDetails.timeToBeat.hastily / 60), "Community estimate"],
                        [Timer, "Main + extras", formatGameMinutes(gameDetails?.timeToBeat?.normally == null ? null : gameDetails.timeToBeat.normally / 60), "Community estimate"],
                        [ChartNoAxesColumn, "Completionist", formatGameMinutes(gameDetails?.timeToBeat?.completely == null ? null : gameDetails.timeToBeat.completely / 60), "Community estimate"],
                        [Gamepad2, "Your playtime", formatGameMinutes(gameDetails?.playtime), "Total played"],
                        [History, "Last played", game.lastPlayed ? formatDate(game.lastPlayed) : "Never", "Latest session"],
                    ].map(([Icon, label, value, detail], index) => {
                        const StatIcon = Icon as typeof Clock;
                        return <div key={label as string} className={`rounded-xl border p-3.5 ${index > 2 ? "border-cyan-100/15 bg-cyan-100/5" : "border-white/8 bg-white/3"}`}>
                            <div className="flex items-center gap-2 text-[10px] uppercase tracking-wider text-white/45"><StatIcon size={14} className="text-cyan-100/65" /> {label as string}</div>
                            <p className="mt-2 text-lg font-light tabular-nums text-white/85">{value as string}</p>
                            <p className="mt-0.5 text-[11px] text-white/35">{detail as string}</p>
                        </div>;
                    })}
                </div>
            </section>
            <div className="mb-6 grid items-stretch gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
                <section className="flex min-w-0 flex-col rounded-2xl border border-white/8 bg-black/20 p-5 md:p-7">
                    <div className="mb-5 flex items-center justify-between gap-3">
                        <div>
                            <div className="text-xs font-medium uppercase tracking-[0.18em] text-white/40">Reviews</div>
                            <h2 className="mt-1 text-lg font-light text-white/85">Your take</h2>
                        </div>
                        <span className="text-xs text-white/30">{gameDetails?.myReviews?.length ?? 0} reviews</span>
                    </div>
                    {!!gameDetails?.myReviews?.length &&
                        <div className="flex-1 space-y-3">
                            {gameDetails.myReviews.map((review) => (
                                <article key={review.id} className="relative overflow-hidden rounded-xl border border-amber-200/20 bg-linear-to-br from-amber-100/9 via-white/[0.035] to-transparent p-4 md:p-5">
                                    <div className="absolute inset-y-0 left-0 w-1 bg-amber-200/55" />
                                    <div className="flex items-start justify-between gap-3 pl-2">
                                        <div>
                                            <div className="flex items-center gap-2">
                                                <Star size={14} className="fill-amber-100 text-amber-100" />
                                                <span className="text-xs font-semibold text-amber-50">Your review</span>
                                                <span className="rounded-full border border-amber-100/15 bg-amber-100/5 px-2 py-0.5 text-[9px] uppercase tracking-wider text-amber-100/55">{review.type}</span>
                                            </div>
                                            <p className="mt-1.5 text-[11px] text-white/40">{review.date ? formatDate(review.date) : "Date not set"}</p>
                                        </div>
                                        <div className="flex shrink-0 items-center gap-1.5">
                                            {review.rating != null && (
                                                <span className="rounded-lg border border-amber-100/15 bg-amber-100/10 px-2.5 py-1.5 text-xs font-medium tabular-nums text-amber-50">
                                                    ★ {calculateRating(review.rating, config?.gamePreferences.ratingSystem || "over5")}
                                                </span>
                                            )}
                                            <Button
                                                variant="ghost" size="icon-lg"
                                                title="Edit review"
                                                className="size-9 rounded-lg text-white/35 hover:bg-cyan-400/10 hover:text-cyan-200"
                                                onClick={() => handleEditReview(review)}
                                            >
                                                <Pencil size={16} />
                                            </Button>
                                            <Button
                                                variant="ghost" size="icon-lg"
                                                title="Delete review"
                                                className="size-9 rounded-lg text-white/35 hover:bg-rose-400/10 hover:text-rose-200"
                                                onClick={() => handleDeleteReview(review)}
                                            >
                                                <Trash2 size={16} />
                                            </Button>
                                        </div>
                                    </div>
                                    {review.review && (
                                        <div className="review-content soft-scrollbar mt-4 max-h-56 overflow-y-auto pr-1 text-sm leading-6">
                                            <div dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(review.review) }} />
                                        </div>
                                    )}
                                </article>)
                            )}
                        </div>
                    }
                    {!gameDetails?.myReviews?.length && (
                        <div className="flex min-h-36 flex-1 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-white/10 bg-white/2 text-center">
                            <MessageSquare size={20} className="text-white/30" />
                            <p className="text-sm text-white/60">No reviews yet</p>
                            <p className="text-xs text-white/35">Your reviews will appear here.</p>
                        </div>
                    )}
                </section>
                <section className="flex min-w-0 flex-col rounded-2xl border border-white/8 bg-black/20 p-5 md:p-7">
                    <div className="mb-5">
                        <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-[0.18em] text-white/40"><Star size={14} /> IGDB</div>
                        <h2 className="mt-1 text-lg font-light text-white/85">Community reviews</h2>
                    </div>
                    {gameDetails?.ratings?.rating_count != null && (
                        <div className="mb-3 rounded-xl border border-cyan-100/15 bg-cyan-100/5 p-4">
                            <p className="text-[10px] uppercase tracking-wider text-white/45">IGDB community</p>
                            <div className="mt-1 flex items-baseline justify-between gap-2">
                                <span className="text-2xl font-light text-cyan-100/90">{gameDetails.ratings.rating == null ? "—" : Math.round(gameDetails.ratings.rating)}<span className="text-xs text-white/40"> / 100</span></span>
                                <span className="text-xs text-white/50">{gameDetails.ratings.rating_count.toLocaleString()} user ratings</span>
                            </div>
                        </div>
                    )}
                    <div className="flex flex-1 flex-col gap-2">
                        {[
                            ["Critic rating", gameDetails?.ratings?.aggregated_rating, gameDetails?.ratings?.aggregated_rating_count],
                            ["Total rating", gameDetails?.ratings?.total_rating, gameDetails?.ratings?.total_rating_count],
                        ].map(([label, score, count]) => (
                            <div key={label} className="flex-1 rounded-xl border border-white/8 bg-white/3 p-3">
                                <div className="flex items-center justify-between gap-2">
                                    <span className="text-xs text-white/65">{label}</span>
                                    <span className="text-sm font-medium tabular-nums text-cyan-100/85">{score == null ? "—" : Math.round(Number(score))}{score != null && <span className="text-[10px] text-white/35"> / 100</span>}</span>
                                </div>
                                <div className="mt-2 h-1 overflow-hidden rounded-full bg-white/8"><div className="h-full rounded-full bg-cyan-100/60" style={{ width: `${Math.max(0, Math.min(100, Number(score) || 0))}%` }} /></div>
                                <p className="mt-1.5 text-[10px] text-white/35">{count == null ? "No ratings available" : `${Number(count).toLocaleString()} ratings`}</p>
                            </div>
                        ))}
                    </div>
                </section>
            </div>

            <section className="mb-8 rounded-2xl border border-white/8 bg-black/20 p-5 md:p-7">
                <div className="mb-4 flex items-end justify-between gap-3">
                    <div>
                        <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-[0.18em] text-white/40">
                            <Images size={14} /> Gallery
                        </div>
                        <h2 className="mt-1 text-lg font-light text-white/85">
                            Game screenshots
                        </h2>
                    </div>
                    <span className="text-xs text-white/30">
                        {gameDetails?.gallery?.length ?? 0} images
                    </span>
                </div>
                {gameDetails?.gallery?.length
                    ? (
                        <div className="soft-scrollbar flex gap-3 overflow-x-auto pb-3">
                            {gameDetails.gallery.map((image) => (
                                <div key={image.id} className="group relative aspect-video w-[min(72vw,320px)] shrink-0 overflow-hidden rounded-xl border border-white/8 bg-white/5 sm:w-90">
                                    <img src={`https://images.igdb.com/igdb/image/upload/t_1080p/${image.image_id}.jpg`} loading="lazy" className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]" />
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div className="flex h-36 items-center justify-center rounded-xl border border-dashed border-white/10 bg-white/2 text-xs text-white/35">
                            No images available
                        </div>
                    )
                }
            </section>

            <section className="mb-8 rounded-2xl border border-white/8 bg-black/20 p-5 md:p-7">
                <div className="mb-5 flex items-end justify-between gap-3">
                    <div>
                        <div className="text-xs font-medium uppercase tracking-[0.18em] text-white/40">Discover</div>
                        <h2 className="mt-1 text-lg font-light text-white/85">Similar Games</h2>
                    </div>
                    <span className="text-xs text-white/30">You may also like</span>
                </div>
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
                    {(gameDetails?.similar ?? []).map((similar) => {
                        const releaseDate = similar.first_release_date ? new Date(similar.first_release_date * 1000).toISOString().split("T")[0] : null;
                        return (
                            <div
                                key={similar.id}
                                onClick={() => handleOpenSimilarGame(similar.url, similar.library_id)}
                                className="min-w-0 flex-col justify-start whitespace-normal rounded-xl group"
                            >
                                <div className="cursor-pointer  aspect-2/3 overflow-hidden w-full rounded-xl border border-white/8 bg-white/5 transition duration-300 group-hover:-translate-y-1 group-hover:border-white/25 group-hover:shadow-cyan-950/30">
                                    {similar.cover.image_id
                                        ? (
                                            <img
                                                src={`https://images.igdb.com/igdb/image/upload/t_1080p/${similar.cover.image_id}.jpg`}
                                                loading="lazy"
                                                className="h-full w-full object-cover"
                                            />
                                        ) : (
                                            <PosterFallback iconSize={34} type="game" />
                                        )
                                    }
                                </div>
                                <span className="mt-2.5 block w-full truncate px-1 text-sm font-medium text-white/75 transition hover:text-cyan-100 cursor-pointer" title={similar.name}>
                                    {similar.name}
                                </span>
                                <span className="mt-1 flex w-full items-center justify-between px-1 pb-2 text-[11px] text-white/35">
                                    <span>
                                        {releaseDate ? releaseDate.slice(0, 4) : "Release date unknown"}
                                    </span>

                                    <span className="inline-flex items-center gap-1 text-cyan-100/80 cursor-pointer hover:text-cyan-100">
                                        {similar.library_id ? (
                                            <>
                                                <Film size={11} /> In library
                                            </>
                                        ) : (
                                            <>
                                                <ExternalLink size={11} /> IGDB
                                            </>
                                        )}
                                    </span>
                                </span>
                            </div>
                        )
                    })}
                    {!gameDetails?.similar?.length &&
                        <div className="col-span-full rounded-xl border border-dashed border-white/10 p-8 text-center text-xs text-white/35">
                            No similar games available.
                        </div>
                    }
                </div>
            </section>
            <Button
                variant="ghost"
                size="icon"
                onClick={handleScrollToTop}
                className="cursor-pointer absolute bottom-5 right-5 z-20 h-10 w-10 rounded-full border border-white/15 bg-zinc-900/90 text-white/70 shadow-xl backdrop-blur hover:bg-white/15 hover:text-white md:bottom-7 md:right-7"
            >
                <ArrowUp size={16} />
            </Button>
            {openPosterSelection && (
                <GamePosterSelectionModal
                    open={openPosterSelection}
                    onOpenChange={setOpenPosterSelection}
                    game={game}
                    onClose={() => setOpenPosterSelection(false)}
                />
            )}
            {openGameSetup && (
                <GameTrackingModal
                    game={game}
                    open={openGameSetup}
                    onOpenChange={setOpenGameSetup}
                    onClose={() => setOpenGameSetup(false)}
                />
            )}
            {openBackgroundSelection && (
                <GameBackgroundSelectionModal
                    open={openBackgroundSelection}
                    onOpenChange={setOpenBackgroundSelection}
                    game={game}
                    onClose={() => setOpenBackgroundSelection(false)}
                />
            )}
            {openSourcesList && (
                <SourcesListModal
                    open={openSourcesList}
                    onOpenChange={setOpenSourcesList}
                    type="game"
                    media={game}
                />
            )}
            {openLocalReview && (
                <LocalReviewModal
                    open={openLocalReview}
                    onOpenChange={setOpenLocalReview}
                    media={game}
                    type="game"
                    review={selectedReview}
                    onClose={() => {
                        setOpenLocalReview(false)
                        setSelectedReview(undefined)
                    }}
                />
            )}
            {passwordRequest && (
                <ArchivePasswordModal
                    message={passwordRequest.message}
                    onClose={() => setPasswordRequest(null)}
                    onSubmit={(password) => {
                        const retry = passwordRequest.retry;
                        setPasswordRequest(null);
                        void retry(password);
                    }}
                />
            )}
        </div>
    );
}


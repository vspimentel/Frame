import PosterFallback from "#components/fallbacks/poster-fallback";
import { Button } from "#components/ui/button";
import DOMPurify from "dompurify";
import { ArrowLeft, ArrowUp, CalendarDays, Clapperboard, Clock3, ExternalLink, FilePlus2, FileText, Film, FolderOpen, Globe2, HardDrive, Headphones, Image, Images, Languages, Link2, LoaderCircle, MonitorPlay, Pencil, Play, Plus, RefreshCcw, Search, Star, Trash2, User, Users, Video, type LucideIcon } from "lucide-react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { ChangeEvent, useEffect, useMemo, useRef, useState } from "react";
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuSeparator, ContextMenuTrigger } from "#components/ui/context-menu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "#components/ui/select";
import prettyBytes from "pretty-bytes";
import { formatDate, formatDateShort, formatMinutes, formatSeconds, getCountryName, getLanguageName, safeParse, showToast } from "#utils/common";
import { useUpdateMovieFiles } from "#hooks/actions/movies/useUpdateMovieFiles";
import { useAddSubtitleFile } from "#hooks/actions/subtitles/useAddSubtitleFile";
import MoviePosterSelectionModal from "#components/modals/movies/poster-selection";
import MovieBackgroundSelectionModal from "#components/modals/movies/background-selection";
import { Genre, MovieExtra } from "#types/movies";
import { useLetterboxdReview } from "#hooks/actions/movies/useLetterboxdReview";
import { useLetterboxdSession } from "#hooks/services/config/useLetterboxdSession";
import { useCalculateHash } from "#hooks/actions/subtitles/useCalculateHash";
import SubtitlesSearchModal from "#components/modals/movies/subtitles-search";
import LocalReviewModal from "#components/modals/local-review";
import { DownloadSource, PlaybackResult, SubtitleFile } from "../../main/types/common";
import { useAppContext } from "#hooks/common/usePageContext";
import { useGetMovieDetails } from "#hooks/services/movies/useGetMovieDetails";
import { useDeleteLocalReview } from "#hooks/actions/history/useDeleteLocalReview";
import { useScrollToTop } from "#hooks/common/useScrollToTop";
import ConfirmationAlert from "#components/modals/confirmation-alert";
import { useAddMovieFolder } from "#hooks/actions/movies/useAddMovieFolder";
import { Review } from "#types/history";
import { useAskAlert } from "#hooks/common/useAskAlert";
import { useQueryClient } from "@tanstack/react-query";
import { Episode, Resolution } from "#types/common";
import { buildSubtitleItems, calculateRating, DEFAULT_RESOLUTION, formatDuration, getExtension, toLanguageItem } from "#utils/details";
import ThumbnailSelectionModal from "#components/modals/tv/thumbnail-selection";
import EpisodeCard from "#components/tv/episode-card";
import { useChangeMovieFile } from "#hooks/actions/movies/useChangeMovieFile";
import { TMDBMovieCrewMember } from "../../main/types/tmdb";
import MovieExtrasSelectionModal from "#components/modals/movies/extras-selection";
import SourcesListModal from "#components/modals/sources-list";

const MovieDetailsPage = () => {
    const { config } = useAppContext();

    const { movieId } = useParams();
    const [searchParams] = useSearchParams();

    const { data: movieDetails, isLoading, error } = useGetMovieDetails(movieId ? parseInt(movieId) : 0);

    const movie = movieDetails?.movie;

    const { episodeGroups, resolution, extension, audioCodecs, audioLanguagesItems, subtitleFiles,
        subtitleLanguagesItems, torrents, links, genres, countries, directors, playbackProgress } = useMemo(() => {
            const episodeGroups = movieDetails?.episodeGroups.map(group => ({
                ...group,
                episodes: movieDetails?.extras.filter(ep => ep.groupId === group.id) || []
            })) || [];

            const sources = safeParse<DownloadSource[]>(movie?.sources, []);
            const subtitleFiles = safeParse<SubtitleFile[]>(movie?.subtitleFiles, []);
            const crew: TMDBMovieCrewMember[] = movieDetails?.crew ?? [];
            const playbackProgress = movie?.duration && movie?.lastPlaytime
                ? Math.min(100, Math.round(((movie.lastPlaytime / 60) / movie.duration) * 100))
                : 0;

            return {
                episodeGroups,
                resolution: safeParse<Resolution>(movie?.resolution, DEFAULT_RESOLUTION),
                extension: getExtension(movie?.videoFile || null),
                audioCodecs: safeParse<string[]>(movie?.audioCodecs, []),
                audioLanguagesItems: safeParse<string[]>(movie?.audioLanguages, []).map(toLanguageItem),
                subtitleFiles,
                subtitleLanguagesItems: buildSubtitleItems(
                    safeParse<string[]>(movie?.subtitleLanguages, []),
                    subtitleFiles.map(file => file.language),
                ),
                torrents: sources.filter(source => source.type === "torrent"),
                links: sources.filter(source => source.type === "link"),
                genres: safeParse<Genre[]>(movie?.genres, []),
                countries: safeParse<string[]>(movie?.countries, []).map(country => getCountryName(country) || country),
                directors: crew.filter(member => member.job === "Director").map(member => member.name),
                playbackProgress,
            };
        }, [movie, movieDetails?.crew, movieDetails?.episodeGroups, movieDetails?.extras]);

    const [audioLanguage, setAudioLanguage] = useState<string>("");
    const [subtitleLanguage, setSubtitleLanguage] = useState<string>("none");
    const [languagesAreSet, setLanguagesAreSet] = useState<boolean>(false);

    const subtitleFile = useMemo(
        () => subtitleFiles.find((subtitle) => subtitle.language === subtitleLanguage)?.file ?? null,
        [subtitleFiles, subtitleLanguage]
    );

    useEffect(() => {
        if (!movie) return;
        setSubtitleLanguage(movie.selectedSubtitleLanguage || "none");
        setAudioLanguage(movie.selectedAudioLanguage || "");
        setLanguagesAreSet(true);
    }, [movie?.id, movie?.selectedAudioLanguage, movie?.selectedSubtitleLanguage]);

    const [playingMovie, setPlayingMovie] = useState<boolean>(false);
    const [movieFinished, setMovieFinished] = useState<boolean>(false);
    const [playingExtra, setPlayingExtra] = useState<MovieExtra | null>(null);

    const [shouldPlay, setShouldPlay] = useState<boolean>(searchParams.get("play") === "true");

    const { ask: continuePlayingAsk, alertProps: continuePlayingAlertProps } = useAskAlert("continue", "restart");
    const { ask: confirmMarkMovieAsk, alertProps: markMovieAlertProps } = useAskAlert("mark-finished");
    const queryClient = useQueryClient();

    const reviewButtonRef = useRef<HTMLButtonElement>(null);

    const handlePlayMovie = async () => {
        if (!movie || !movie.videoFile || playingMovie || playingExtra) return;

        setPlayingMovie(true);
        setMovieFinished(false);

        try {
            const answer = movie.lastPlaytime && movie.lastPlaytime > 0
                ? await continuePlayingAsk()
                : "restart";

            if (answer === "cancel") {
                setPlayingMovie(false);
                return;
            }

            const result = await window.electron.playMovie(
                movie.id,
                subtitleFile ?? subtitleLanguage,
                audioLanguage,
                answer === "continue"
            );

            if (!result.success) throw new Error(result.message || "Could not start playback.");
        } catch (error) {
            setPlayingMovie(false);
            showToast({
                title: "Error playing movie",
                message: error instanceof Error ? error.message : "An unexpected error occurred",
                type: "error",
            });
        }
    };

    useEffect(() => {
        return window.electron.movieClosed(async (payload: PlaybackResult) => {
            if (!playingMovie) return;

            if (payload.finished) {
                const answer = await confirmMarkMovieAsk();
                if (answer === "mark-finished") {
                    setMovieFinished(true);
                    reviewButtonRef.current?.click();
                }
            }

            setPlayingMovie(false);
            queryClient.invalidateQueries({ queryKey: ["movieDetails", movie?.id] });
        });
    }, [movie?.id, playingMovie]);

    useEffect(() => {
        if (!shouldPlay || !movie || !languagesAreSet) return;
        setShouldPlay(false);
        if (movie.folder) handlePlayMovie();
    }, [shouldPlay, movie, languagesAreSet]);

    const handlePlayExtra = async (extra: MovieExtra) => {
        if (!movie || playingExtra || playingMovie) return;

        setPlayingExtra(extra);

        try {
            const result = await window.electron.playMovieExtra(extra.id);
            if (!result.success) throw new Error(result.message || "Could not start playback.");
        } catch (error) {
            setPlayingExtra(null);
            showToast({
                title: "Error playing extra",
                message: error instanceof Error ? error.message : "An unexpected error occurred",
                type: "error",
            });
        }
    };

    useEffect(() => {
        return window.electron.movieExtraClosed(async (_payload: PlaybackResult) => {
            setPlayingExtra(null);
            queryClient.invalidateQueries({ queryKey: ["movieDetails", movie?.id] });
        });
    }, [movie?.id]);

    const handleOpenFolder = async () => {
        if (!movie || !movie.folder) return;
        const result = await window.electron.openFolder("movies", movie.folder, (movie.root || undefined));
        if (!result.success) showToast({
            title: "Error opening folder",
            message: result.message,
            type: "error",
        });
    };

    const addMovieFolder = useAddMovieFolder();

    const handleAddMovieFolder = async () => {
        if (!movie) return;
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
            const result = await addMovieFolder.mutateAsync({ movieId: movie.id, folderPath: folder });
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

    const { mutateAsync: makeReviewOnLetterboxd, isPending: isMakingReviewOnLetterboxd } = useLetterboxdReview();
    const { username } = useLetterboxdSession();

    const handleMakeReviewOnLetterboxd = async () => {
        if (!movie || !username) return;
        try {
            const result = await makeReviewOnLetterboxd({ movieId: movie.id });
            showToast({
                title: "Review posted",
                message: result.message,
                type: result.success ? "success" : "error",
            });
        } catch (error) {
            showToast({
                title: "Could not post review",
                message: error instanceof Error ? error.message : "An unexpected error occurred",
                type: "error",
            });
        }
    };

    const [openLocalReview, setOpenLocalReview] = useState(false);

    const handleOpenLocalReview = () => {
        if (!movie) return;
        setOpenLocalReview(true);
    };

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
            const result = await deleteReview.mutateAsync({ type: "movie", review });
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

    const [openPosterMenu, setOpenPosterMenu] = useState(false);
    const [openBackdropMenu, setOpenBackdropMenu] = useState(false);

    useEffect(() => {
        const handleScroll = () => {
            setOpenPosterMenu(false);
            setOpenBackdropMenu(false);
        };
        window.addEventListener("scroll", handleScroll, true);
        return () => window.removeEventListener("scroll", handleScroll, true);
    }, []);

    const [openPosterSelection, setOpenPosterSelection] = useState(false);
    const [openBackgroundSelection, setOpenBackgroundSelection] = useState(false);

    const [openThumbnailSelection, setOpenThumbnailSelection] = useState(false);
    const [openExtraSelection, setOpenExtraSelection] = useState(false);

    const fileInputRef = useRef<HTMLInputElement>(null);

    const changeMovieFile = useChangeMovieFile();

    const handleChangeMovieFile = async (file: File) => {
        if (!movie) return;
        try {
            const result = await changeMovieFile.mutateAsync({ movieId: movie.id, file: file });
            showToast({
                title: "Movie file changed",
                message: result.message,
                type: result.success ? "success" : "error",
            });
        } catch (error) {
            showToast({
                title: "Movie file not changed",
                message: error instanceof Error ? error.message : "An unexpected error occurred",
                type: "error",
            });
        }
    };

    const updateFiles = useUpdateMovieFiles();

    const handleUpdateFiles = async () => {
        if (!movie || !movie.folder) return;
        try {
            const result = await updateFiles.mutateAsync({ movieId: movie.id });
            showToast({
                title: result.success ? "Files updated" : "Files not updated",
                message: result.message,
                type: result.success ? "success" : "error",
            });
        } catch (error) {
            showToast({
                title: "Files not updated",
                message: error instanceof Error ? error.message : "An unexpected error occurred",
                type: "error",
            });
        }
    };

    const subtitleInputRef = useRef<HTMLInputElement>(null);

    const addSubtitleFile = useAddSubtitleFile();

    const handleAddSubtitleFile = async (file: File) => {
        if (!movie) return;
        try {
            const result = await addSubtitleFile.mutateAsync({ mediaId: movie.id, type: "movie", subtitleFile: file });
            showToast({
                title: "Subtitle file added",
                message: result.message,
                type: result.success ? "success" : "error",
            });
        } catch (error) {
            showToast({
                title: "Subtitle file not added",
                message: error instanceof Error ? error.message : "An unexpected error occurred",
                type: "error",
            });
        }
    };

    const [openSubtitleSearch, setOpenSubtitleSearch] = useState(false);
    const { mutateAsync: calculateHash, isPending: isCalculatingHash } = useCalculateHash();

    const handleSearchSubtitles = async () => {
        if (!movie) return;
        if (!movie.ohash) {
            try {
                const result = await calculateHash({ mediaId: movie.id, type: "movie" });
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

    const [openSourcesList, setOpenSourcesList] = useState(false);

    const navigate = useNavigate();

    const handleOpenSimilarMovie = async (tmdbId: number, libraryId: number | null) => {
        if (libraryId) {
            navigate(`/movies/${libraryId}`);
        } else {
            const result = await window.electron.openExternalLink(`https://www.themoviedb.org/movie/${tmdbId}`);
            if (!result.success) showToast({ title: "Could not open movie", message: result.message, type: "error" });
        }
    };

    const scrollRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        scrollRef.current?.scrollTo({ top: 0, behavior: "auto" });
        window.scrollTo({ top: 0, behavior: "auto" });
    }, [movieId, isLoading]);

    const { handleScrollToTop } = useScrollToTop(scrollRef);

    if (isLoading) {
        return (
            <div className="flex h-full w-full flex-col items-center justify-center gap-3 text-white/55">
                <LoaderCircle size={26} className="animate-spin text-cyan-100/70" />
                <span className="text-xs tracking-wide">Loading…</span>
            </div>
        )
    }

    if (error || !movie) {
        return (
            <div className="mx-auto flex h-full w-full max-w-375 flex-col items-center justify-center gap-4 p-6 text-center">
                <div className="flex size-14 items-center justify-center rounded-2xl border border-white/10 bg-white/5 text-white/45">
                    <Clapperboard size={24} />
                </div>
                <div>
                    <h1 className="text-lg font-medium text-white/85">
                        Movie not found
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

    const movieMetadataRows: [LucideIcon, string, string][] = [
        [HardDrive, "File", movie.filesize ? `${prettyBytes(movie.filesize)} · ${extension.toLocaleUpperCase()}` : "No data"],
        [Video, "Resolution", resolution?.tag ? `${resolution.tag} (${resolution.width} × ${resolution.height})` : "No data"],
        [Clapperboard, "Video codec", (movie.videoCodec ? `${movie.videoCodec}` : "No data")],
        [Headphones, "Audio codec", (audioCodecs.length ? `${audioCodecs.join(", ")}` : "No data")],
    ];

    return (
        <div ref={scrollRef} className="soft-scrollbar mx-auto flex h-full w-full max-w-[1800px] flex-col overflow-y-auto p-4 text-white md:p-7">
            <ContextMenu open={openBackdropMenu} onOpenChange={setOpenBackdropMenu}>
                <ContextMenuTrigger className="relative isolate min-h-140 shrink-0 overflow-hidden rounded-3xl border border-white/10 bg-zinc-950 shadow-2xl md:min-h-155">
                    {movie.backdrop
                        ? <img src={movie.backdrop} className="absolute inset-0 -z-20 h-full w-full object-cover opacity-60" />
                        : <div className="absolute inset-0 -z-20 flex items-center justify-center bg-zinc-950/80" />
                    }
                    <div className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,rgba(9,9,11,0.96)_0%,rgba(9,9,11,0.78)_55%,rgba(9,9,11,0.42)_100%),linear-gradient(0deg,rgba(9,9,11,0.96)_0%,transparent_65%)]" />
                    <div className="relative flex justify-between min-h-140 flex-col md:min-h-155">
                        <nav className="flex items-center justify-between p-5 md:px-8 md:pt-7">
                            <Link to="/" className="inline-flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-white/60 transition hover:bg-white/8 hover:text-white">
                                <ArrowLeft size={16} /> Library
                            </Link>
                            <span className="flex items-center gap-2 text-[10px] font-medium uppercase tracking-[0.2em] text-white/35">
                                <Clapperboard size={14} /> FRAME / MOVIES
                            </span>
                        </nav>
                        <div className="grid items-start grid-cols-12 gap-8 px-5 pb-8 pt-10 md:gap-10 md:px-10 md:pb-12">
                            <ContextMenu open={openPosterMenu} onOpenChange={setOpenPosterMenu}>
                                <ContextMenuTrigger className="col-span-3 overflow-hidden rounded-2xl border border-white/15 bg-white/5 shadow-2xl shadow-black/50 w-full">
                                    <div >
                                        <div className="aspect-2/3">
                                            {movie.poster
                                                ? <img src={movie.poster} className="h-full w-full object-cover" />
                                                : <PosterFallback iconSize={42} type="movie" />
                                            }
                                        </div>
                                    </div>
                                </ContextMenuTrigger>
                                <ContextMenuContent className="min-w-48 rounded-xl border-white/10 bg-black/70 p-1 text-white shadow-2xl backdrop-blur-xl">
                                    <ContextMenuItem
                                        className="rounded-lg px-2 py-1 text-sm font-light data-highlighted:bg-white/10 data-highlighted:text-white"
                                        onClick={() => setOpenPosterSelection(true)}
                                    >
                                        <Image size={14} /> Change movie poster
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
                                        {movie.title}
                                    </h1>
                                    {movie.originalTitle && movie.originalTitle.toLowerCase() !== (movie.title || movie.folder || "").toLowerCase() && (
                                        <span className="text-sm leading-normal text-white/40 md:text-base">
                                            ({movie.originalTitle})
                                        </span>
                                    )}
                                </div>
                                <p className="mt-3 max-w-2xl text-sm text-white/60 font-semibold">{movie.tagline}</p>
                                <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-white/50">
                                    <span className="flex items-center gap-1.5">
                                        <Clock3 size={14} />{formatDuration(movie.duration) || "Unknown"}
                                    </span>
                                    <span className="flex items-center gap-1.5">
                                        <CalendarDays size={14} /> {formatDate(movie.releaseDate)}
                                    </span>
                                    <span className="flex items-center gap-1.5">
                                        <User size={14} />{directors.join(", ") || "Unknown"}
                                    </span>
                                    <span className="flex items-center gap-1.5">
                                        <Globe2 size={14} />{countries.join(", ") || "Unknown"}
                                    </span>
                                    <span className="flex items-center gap-1.5">
                                        <Languages size={14} />{movie?.originalLanguage && getLanguageName(movie.originalLanguage) || "Unknown"}
                                    </span>
                                </div>
                                <p className="mt-6 max-w-3xl text-sm leading-7 text-white/65 md:text-base">{movie.overview}</p>
                                <div className="mt-7 flex flex-wrap gap-3">
                                    <Button

                                        onClick={handlePlayMovie}
                                        disabled={!movie.videoFile || playingMovie}
                                        className={`h-11 gap-2 rounded-xl px-5 text-zinc-950 cursor-pointer  ${playingMovie ? "bg-cyan-300" : "bg-cyan-100 hover:bg-cyan-50 hover:text-zinc-950"}`}
                                    >
                                        <Play size={16} fill="currentColor" />{!movie.videoFile ? "No video file" : playingMovie ? "Playing movie..." : "Play movie"}
                                    </Button>
                                    {movie.folder ? (
                                        <Button
                                            onClick={handleOpenFolder}
                                            variant="ghost"
                                            className="h-11 cursor-pointer gap-2 rounded-xl border border-white/15 bg-white/5 px-4 text-white/75 hover:bg-white/10 hover:text-white"
                                        >
                                            <FolderOpen size={16} />Open folder
                                        </Button>
                                    ) : (
                                        <Button
                                            onClick={handleAddMovieFolder}
                                            variant="ghost"
                                            className="h-11 cursor-pointer gap-2 rounded-xl border border-white/15 bg-white/5 px-4 text-white/75 hover:bg-white/10 hover:text-white"
                                        >
                                            <FolderOpen size={16} />Select folder
                                        </Button>
                                    )}
                                    <div className="flex h-11 items-center overflow-hidden rounded-xl border border-emerald-200/15 bg-emerald-300/5">
                                        {movie?.rating ? (
                                            <div className="flex h-full items-center gap-2 border-r border-emerald-200/10 px-3">
                                                <Star size={14} fill="currentColor" className="text-amber-100/80" />
                                                <span className="text-sm font-medium tabular-nums text-white/80">{calculateRating(movie.rating, config?.moviePreferences.ratingSystem || "over5")}</span>
                                                <span className="text-[9px] uppercase tracking-[0.12em] text-white/35">Your rating</span>
                                            </div>
                                        ) : (
                                            <div className="flex h-full items-center gap-2 border-r border-emerald-200/10 px-3">
                                                <Star size={14} className="text-white/35" />
                                                <span className="text-xs font-medium text-white/45">Not rated</span>
                                            </div>
                                        )}
                                        {config?.moviePreferences.reviewWith === "local" ? (
                                            <Button
                                                ref={reviewButtonRef}
                                                onClick={handleOpenLocalReview}
                                                variant="ghost"
                                                className="h-full cursor-pointer justify-between gap-2 rounded-none px-3 text-xs text-emerald-100/75 hover:bg-emerald-300/10 hover:text-emerald-50"
                                            >
                                                Add review <FilePlus2 size={13} />
                                            </Button>
                                        ) : (
                                            <Button
                                                ref={reviewButtonRef}
                                                onClick={handleMakeReviewOnLetterboxd}
                                                disabled={!username || isMakingReviewOnLetterboxd}
                                                variant="ghost"
                                                className="h-full cursor-pointer justify-between gap-2 rounded-none px-3 text-xs text-emerald-100/75 hover:bg-emerald-300/10 hover:text-emerald-50"
                                            >
                                                {isMakingReviewOnLetterboxd
                                                    ? <>Making review... <LoaderCircle size={13} className="animate-spin" /></>
                                                    : <>Review on Letterboxd <ExternalLink size={13} /></>
                                                }
                                            </Button>
                                        )}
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
            <div className="grid items-stretch gap-6 py-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:auto-rows-min">
                <section className="flex h-full min-h-140 flex-col rounded-2xl border border-white/8 bg-linear-to-br from-white/4.5 to-black/20 p-5 shadow-xl md:p-6 lg:col-start-1 lg:row-start-1">
                    <div className="mb-4 flex flex-wrap items-center justify-start gap-3 border-b border-white/8 pb-4">
                        <div>
                            <h2 className="flex items-center gap-2 text-sm font-medium uppercase tracking-[.15em] text-white/70">
                                <Video size={15} className="text-cyan-100/70" /> Feature film
                            </h2>
                            <p className="mt-1 text-[11px] text-white/35">
                                Movie and extras
                            </p>
                        </div>

                    </div>
                    <div className="flex flex-1 flex-col">
                        <ContextMenu>
                            <ContextMenuTrigger className="relative block min-h-80 flex-1 overflow-hidden rounded-xl border border-white/10 bg-black/30 text-left">
                                {movie.thumbnail || movie.backdrop
                                    ? <img src={movie.thumbnail || movie.backdrop || undefined} className="absolute inset-0 size-full object-cover" />
                                    : <div className="absolute inset-0 bg-gray-800" />
                                }
                                <div className="absolute inset-0 bg-linear-to-t from-black/90 via-black/20 to-black/25" />
                                <span className="absolute left-4 top-4 rounded-md border border-white/15 bg-black/45 px-2 py-1 text-[10px] font-medium uppercase tracking-[.15em] text-white/75 backdrop-blur-sm">
                                    Feature film
                                </span>
                                <Button
                                    variant="ghost" size="icon"
                                    disabled={!movie.videoFile || playingMovie}
                                    onClick={handlePlayMovie}
                                    className="absolute left-1/2 top-1/2 size-14 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/25 bg-black/45 text-white shadow-xl backdrop-blur-md hover:bg-white/20 hover:text-white"
                                >
                                    <Play size={22} fill="currentColor" />
                                </Button>
                                <div className="absolute inset-x-0 bottom-0 bg-linear-to-t from-black/95 via-black/70 to-transparent p-4 pt-10 md:p-5 md:pt-12">
                                    <div>
                                        <div className="flex flex-wrap items-center justify-between gap-2 text-[10px]">
                                            <div className="min-w-0 flex-1">
                                                <h3 className="truncate text-sm font-medium text-white/90 md:text-base">{movie.title}</h3>
                                                <p className="mt-0.5 truncate text-[10px] text-white/50">{movie.videoFile || "No video file"}</p>
                                            </div>
                                            <span className="shrink-0 rounded-md border border-white/15 bg-black/45 px-2 py-1 text-[10px] tabular-nums text-white/75 backdrop-blur-sm">
                                                <Clock3 size={11} className="mr-1 inline text-cyan-100/70" />{formatMinutes(movie.duration ?? 0)}
                                            </span>
                                        </div>
                                        <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-white/15">
                                            <div className="h-full rounded-full bg-cyan-100/75 transition-[width] duration-500" style={{ width: `${movieFinished ? 100 : playbackProgress}%` }} />
                                        </div>
                                        <div className="mt-1.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-[9px] text-white/50">
                                            <span>Resume at <span className="ml-0.5 tabular-nums text-white/75">{formatSeconds(movie.lastPlaytime || 0)}</span></span>
                                            <span>Last watched · {movie.lastWatched ? formatDateShort(movie.lastWatched) : "Never"}</span>
                                        </div>
                                    </div>
                                </div>
                            </ContextMenuTrigger>
                            <ContextMenuContent className="min-w-48 rounded-xl border-white/10 bg-black/70 p-1 text-white shadow-2xl backdrop-blur-xl">
                                <ContextMenuItem
                                    onClick={() => setOpenThumbnailSelection(true)}
                                    className="rounded-lg px-2 py-1 text-sm font-light data-highlighted:bg-white/10 data-highlighted:text-white"
                                >
                                    <Image size={14} /> Change thumbnail image
                                </ContextMenuItem>
                                {movie.folder && (
                                    <>
                                        <ContextMenuSeparator className="bg-white/10" />
                                        <ContextMenuItem
                                            onClick={() => fileInputRef.current?.click()}
                                            className="rounded-lg px-2 py-1 text-sm font-light data-highlighted:bg-white/10 data-highlighted:text-white"
                                        >
                                            <input
                                                ref={fileInputRef}
                                                type="file"
                                                accept="video/*"
                                                className="hidden"
                                                onChange={async (event) => {
                                                    const file = event.target.files?.[0];
                                                    if (file) await handleChangeMovieFile(file);
                                                }}
                                            />
                                            <Video size={14} /> Change video file
                                        </ContextMenuItem>
                                    </>
                                )}
                            </ContextMenuContent>
                        </ContextMenu>
                        <section className="mt-4 border-t border-white/8 pt-4">
                            <div className="mb-3 flex items-center justify-between gap-3">
                                <h3 className="flex items-center gap-2 text-xs font-medium uppercase tracking-[.14em] text-white/60">
                                    <MonitorPlay size={14} className="text-cyan-100/65" /> Extras
                                </h3>
                                <div className="flex items-center gap-2">
                                    <Button

                                        variant="ghost"
                                        size="sm"
                                        onClick={() => setOpenExtraSelection(true)}
                                        className="h-7 gap-1 rounded-lg border border-white/8 bg-white/3 px-2 text-[10px] text-white/55 hover:bg-white/8 hover:text-white"
                                    >
                                        <Plus size={12} /> Add section
                                    </Button>
                                </div>
                            </div>
                            {episodeGroups && episodeGroups.length > 0 ? (
                                episodeGroups.map((group) => (
                                    <div key={group.title}>
                                        <div className="flex items-center gap-3 py-2">
                                            <div className="h-px flex-1 bg-violet-200/15" />
                                            <span className="shrink-0 text-[10px] font-medium uppercase tracking-[.14em] text-violet-100/65">
                                                {group.title}
                                            </span>
                                            <div className="h-px flex-1 bg-violet-200/15" />
                                        </div>
                                        <div className="space-y-2">
                                            {group.episodes.map((extra: Episode) => (
                                                <EpisodeCard
                                                    key={extra.id}
                                                    episode={extra}
                                                    type="movie"
                                                    media={movie}
                                                    onThumbnailSelect={() => { }}
                                                    playButton={
                                                        <Button
                                                            variant="ghost" size="icon"
                                                            title="Play episode"
                                                            onClick={() => handlePlayExtra(extra)}
                                                            disabled={!!playingExtra}
                                                            className="size-8 shrink-0 text-white/50 hover:bg-white/10 hover:text-white"
                                                        >
                                                            {playingExtra?.id === extra.id
                                                                ? <LoaderCircle size={13} className="animate-spin" />
                                                                : <Play size={13} />
                                                            }
                                                        </Button>
                                                    }
                                                />

                                            ))}
                                        </div>
                                    </div>
                                ))
                            ) : (
                                <div className="flex min-h-44 flex-col items-center justify-center rounded-xl border border-dashed border-white/10 bg-white/2 px-4 py-4 text-center">
                                    <Film size={17} className="mb-2 text-white/30" />
                                    <p className="text-xs font-medium text-white/60">No extras available</p>
                                    <p className="mt-1 text-[10px] text-white/35">Trailers and bonus videos will appear here.</p>
                                </div>
                            )}
                        </section>
                    </div>
                </section>
                <aside className="rounded-2xl border border-white/8 bg-linear-to-br from-white/4.5 to-black/20 p-5 md:p-6 lg:col-start-2 lg:row-start-1">
                    <div>
                        <div className="mb-3 flex items-center justify-between gap-2">
                            <h3 className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-white/55">
                                <HardDrive size={14} className="text-cyan-100/70" /> Video metadata
                            </h3>
                            {movie.folder && (
                                <Button

                                    variant="ghost"
                                    size="xs"
                                    disabled={updateFiles.isPending}
                                    onClick={handleUpdateFiles}
                                    className="h-7 gap-1.5 rounded-lg border border-white/8 bg-white/3 px-2 text-[10px] text-white/55 hover:bg-white/8 hover:text-white"
                                >
                                    <RefreshCcw size={11} /> Update
                                </Button>
                            )}
                        </div>
                        {movieMetadataRows.map(([Icon, label, value]) => (
                            <div key={label} className="mb-2 flex min-w-0 items-center gap-3 rounded-xl border border-white/8 bg-white/3 p-3">
                                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-cyan-100/10 bg-cyan-100/5 text-cyan-100/65">
                                    <Icon size={15} />
                                </span>
                                <span className="min-w-0 flex-1">
                                    <span className="block text-[9px] uppercase tracking-wider text-white/35">{label}</span>

                                    <span className="mt-1 block truncate text-xs text-white/75" title={value}>{value}</span>
                                </span>
                            </div>
                        ))}
                    </div>
                    <div className="mt-4 border-t border-white/8 pt-4">
                        <h3 className="mb-3 flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-white/55">
                            <Languages size={13} className="text-cyan-100/70" />Preferred tracks
                        </h3>
                        <div>
                            <div className="space-y-1.5">
                                <div className="flex items-end justify-between">
                                    <div className="text-[10px] uppercase tracking-wider text-white/40">Audio</div>
                                    <div className="text-[8px] uppercase tracking-wider text-white/30">
                                        {audioLanguagesItems.length} {audioLanguagesItems.length === 1 ? "track" : "tracks"}
                                    </div>
                                </div>
                                <Select
                                    disabled={!movie.folder || audioLanguagesItems.length === 0}
                                    value={audioLanguage || null}
                                    onValueChange={(value) => setAudioLanguage(value ?? "")}
                                    items={audioLanguagesItems}
                                >
                                    <SelectTrigger className="h-9 w-full rounded-lg border-white/10 bg-white/4 text-xs text-white/75">
                                        <SelectValue placeholder="Unknown" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {audioLanguagesItems.map((item) => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="mt-2.5 space-y-1.5">
                                <div className="flex items-end justify-between">
                                    <div className="text-[10px] uppercase tracking-wider text-white/40">Subtitle</div>
                                    <div className="text-[8px] uppercase tracking-wider text-white/30">
                                        {subtitleLanguagesItems.length > 1
                                            ? `${subtitleLanguagesItems.length - 1} ${subtitleLanguagesItems.length === 2 ? "subtitle" : "subtitles"}`
                                            : "no subtitles"}
                                    </div>
                                </div>
                                <Select
                                    value={subtitleLanguage}
                                    onValueChange={(value) => setSubtitleLanguage(value ?? "none")}
                                    disabled={!movie.folder || subtitleLanguagesItems.length <= 1}
                                    items={subtitleLanguagesItems}
                                >
                                    <SelectTrigger className="h-9 w-full rounded-lg border-white/10 bg-white/4 text-xs text-white/75">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {subtitleLanguagesItems.map((item) => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="mt-2.5 grid grid-cols-2 gap-2">
                                <input
                                    ref={subtitleInputRef}
                                    type="file"
                                    accept=".srt,.vtt,.ass,.ssa,.sub,.idx,.txt"
                                    className="hidden"
                                    onChange={(event: ChangeEvent<HTMLInputElement>) => {
                                        const file = event.target.files?.[0];
                                        if (file) handleAddSubtitleFile(file);
                                    }}
                                />
                                <Button

                                    variant="ghost"
                                    size="sm"
                                    className="h-8 w-full justify-center gap-1.5 rounded-lg border border-white/8 px-2 text-[11px] text-white/50"
                                    onClick={() => subtitleInputRef.current?.click()}
                                    disabled={!movie.folder}
                                >
                                    <FilePlus2 size={13} /> Add file
                                </Button>
                                <Button

                                    variant="ghost"
                                    size="sm"
                                    className="h-8 w-full justify-center gap-1.5 rounded-lg border border-white/8 px-2 text-[11px] text-white/50"
                                    onClick={handleSearchSubtitles}
                                    disabled={!movie.videoFile || isCalculatingHash}
                                >
                                    {isCalculatingHash
                                        ? <LoaderCircle size={13} className="animate-spin" />
                                        : <Search size={13} />}
                                    {isCalculatingHash ? "Hashing..." : "Find online"}
                                </Button>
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
            <section className="mb-8 rounded-2xl border border-white/8 bg-black/20 p-5 md:p-7">
                <div className="mb-5 flex items-center justify-between gap-3">
                    <div>
                        <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-[0.18em] text-cyan-100/50">
                            <Users size={14} /> Characters
                        </div>
                        <h2 className="mt-1 text-lg font-light text-white/85">On screen</h2>
                    </div>
                    <span className="rounded-full border border-white/8 bg-white/4 px-2.5 py-1 text-[10px] text-white/45">
                        {movieDetails?.cast?.length ?? 0} performers
                    </span>
                </div>
                <div className="soft-scrollbar max-h-112.5 overflow-y-auto pr-1">
                    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                        {(movieDetails?.cast ?? []).map((person) => (
                            <article key={person.id} className="flex min-w-0 items-center gap-3 rounded-xl border border-white/8 bg-linear-to-r from-cyan-100/[0.035] to-transparent p-2.5 transition-colors hover:border-cyan-100/15 hover:bg-white/5">
                                <div className="flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-white/10 bg-zinc-900">
                                    {person.profile_path
                                        ? <img src={`https://image.tmdb.org/t/p/w185${person.profile_path}`} loading="lazy" className="h-full w-full object-cover object-center" />
                                        : <Users size={17} className="text-white/25" />
                                    }
                                </div>
                                <div className="min-w-0 flex-1">
                                    <h3 className="truncate text-xs font-medium text-white/80" title={person.name}>
                                        {person.name}
                                    </h3>
                                    <p className="mt-1 truncate text-[11px] text-white/40" title={person.character}>
                                        as {person.character || "Unknown role"}
                                    </p>
                                </div>
                                <span className="shrink-0 rounded-md border border-cyan-100/10 bg-cyan-100/5 px-2 py-1 text-[9px] uppercase tracking-wider text-cyan-100/50">Cast</span>
                            </article>
                        ))}
                        {!movieDetails?.cast?.length &&
                            <div className="col-span-full rounded-xl border border-dashed border-white/10 p-8 text-center text-xs text-white/35">
                                Cast information is unavailable.
                            </div>
                        }
                    </div>
                </div>
            </section>

            <section className="mb-8 rounded-2xl border border-white/8 bg-black/20 p-5 md:p-7">
                <div className="mb-5 flex items-center justify-between gap-3">
                    <div>
                        <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-[0.18em] text-violet-100/50">
                            <Film size={14} /> Crew
                        </div>
                        <h2 className="mt-1 text-lg font-light text-white/85">Behind the scenes</h2>
                    </div>
                    <span className="rounded-full border border-white/8 bg-white/4 px-2.5 py-1 text-[10px] text-white/45">
                        {movieDetails?.crew?.length ?? 0} crew members
                    </span>
                </div>
                <div className="soft-scrollbar max-h-112.5 overflow-y-auto pr-1">
                    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                        {(movieDetails?.crew ?? []).map((person, index) => (
                            <article key={`${person.id}-${person.job}-${index}`} className="flex min-w-0 items-center gap-3 rounded-xl border border-white/8 bg-linear-to-r from-white/[0.035] to-transparent p-3 transition-colors hover:border-violet-100/15 hover:bg-white/5">
                                <div className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-white/10 bg-zinc-900">
                                    {person.profile_path
                                        ? <img src={`https://image.tmdb.org/t/p/w185${person.profile_path}`} loading="lazy" className="h-full w-full object-cover" />
                                        : <Film size={17} className="text-white/25" />
                                    }
                                </div>
                                <div className="min-w-0 flex-1">
                                    <h3 className="truncate text-xs font-medium text-white/80" title={person.name}>
                                        {person.name}
                                    </h3>
                                    <p className="mt-1 truncate text-[11px] text-white/40" title={person.job}>
                                        {person.job}
                                    </p>
                                </div>
                                <span className="shrink-0 rounded-md border border-violet-100/10 bg-violet-100/5 px-2 py-1 text-[9px] uppercase tracking-wider text-violet-100/50">
                                    Crew
                                </span>
                            </article>
                        ))}
                        {!movieDetails?.crew?.length &&
                            <div className="col-span-full rounded-xl border border-dashed border-white/10 p-8 text-center text-xs text-white/35">
                                Crew information is unavailable.
                            </div>
                        }
                    </div>
                </div>
            </section>

            <section className="mb-6 rounded-2xl border border-white/8 bg-black/20 p-5 md:p-7">
                <div className="mb-5 flex items-center justify-between gap-3">
                    <div>
                        <div className="text-xs font-medium uppercase tracking-[0.18em] text-white/40">Reviews</div>
                        <h2 className="mt-1 text-lg font-light text-white/85">Your take & community</h2>
                    </div>
                    <span className="text-xs text-white/30">{movieDetails?.reviews?.length ?? 0} community reviews</span>
                </div>
                {!!movieDetails?.myReviews?.length &&
                    <div className="mb-4 space-y-3">
                        {movieDetails.myReviews.map((review) => (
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
                                                ★ {calculateRating(review.rating, config?.moviePreferences.ratingSystem || "over5")}
                                            </span>
                                        )}
                                        {!review.letterboxdId && (
                                            <>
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
                                            </>
                                        )}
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
                <div className="soft-scrollbar max-h-112.5 overflow-y-auto pr-1">
                    <div className="grid gap-3 md:grid-cols-2">
                        {(movieDetails?.reviews ?? []).slice(0, 6).map((review) => (
                            <article key={review.id} className="rounded-xl border border-white/7 bg-white/2.5 p-4 transition-colors hover:border-white/12 hover:bg-white/4 md:p-5">
                                <div className="flex items-center justify-between gap-3">
                                    <div className="flex min-w-0 items-center gap-3">
                                        <div className="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full border border-white/8 bg-white/5 text-xs text-white/55">
                                            {review.author_details.avatar_path
                                                ? <img src={`https://image.tmdb.org/t/p/w185${review.author_details.avatar_path}`} className="h-full w-full object-cover" />
                                                : (review.author_details.username || review.author_details.name || "?").slice(0, 1)}
                                        </div>
                                        <div className="min-w-0">
                                            <div className="truncate text-sm text-white/75">
                                                {review.author_details.username || review.author_details.name}
                                            </div>
                                            <div className="text-[10px] text-white/35">
                                                Community review
                                            </div>
                                        </div>
                                    </div>
                                    {review.author_details.rating != null &&
                                        <span className="shrink-0 rounded-md border border-amber-200/10 bg-amber-200/5 px-2 py-1 text-[10px] text-amber-100/65">
                                            ★ {review.author_details.rating}/10
                                        </span>
                                    }
                                </div>
                                <div className="review-content soft-scrollbar mt-4 max-h-56 overflow-y-auto pr-1 text-sm leading-6">
                                    <div dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(review.content) }} />
                                </div>
                            </article>
                        ))}
                        {!movieDetails?.reviews?.length && !movieDetails?.myReviews?.length &&
                            <div className="col-span-full rounded-xl border border-dashed border-white/10 p-8 text-center text-xs text-white/35">
                                No reviews available yet.
                            </div>
                        }
                    </div>
                </div>
            </section >

            <section className="mb-8 rounded-2xl border border-white/8 bg-black/20 p-5 md:p-7">
                <div className="mb-4 flex items-end justify-between gap-3">
                    <div>
                        <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-[0.18em] text-white/40">
                            <Images size={14} /> Gallery
                        </div>
                        <h2 className="mt-1 text-lg font-light text-white/85">
                            Stills from the film
                        </h2>
                    </div>
                    <span className="text-xs text-white/30">
                        {movieDetails?.gallery?.length ?? 0} images
                    </span>
                </div>
                {movieDetails?.gallery?.length
                    ? (
                        <div className="soft-scrollbar flex gap-3 overflow-x-auto pb-3">
                            {movieDetails.gallery.map((image, index) => (
                                <div key={`${image.file}-${index}`} className="group relative aspect-video w-[min(72vw,320px)] shrink-0 overflow-hidden rounded-xl border border-white/8 bg-white/5 sm:w-90">
                                    <img src={`https://image.tmdb.org/t/p/w780${image.file}`} loading="lazy" className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]" />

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
                        <h2 className="mt-1 text-lg font-light text-white/85">Similar movies</h2>
                    </div>
                    <span className="text-xs text-white/30">You may also like</span>
                </div>
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
                    {(movieDetails?.similar ?? []).map((similar) => (
                        <div
                            key={similar.id}
                            onClick={() => handleOpenSimilarMovie(similar.id, similar.library_id)}
                            className="min-w-0 flex-col justify-start whitespace-normal rounded-xl group"
                        >
                            <div className="cursor-pointer  aspect-2/3 overflow-hidden w-full rounded-xl border border-white/8 bg-white/5 transition duration-300 group-hover:-translate-y-1 group-hover:border-white/25 group-hover:shadow-cyan-950/30">
                                {similar.poster_path
                                    ? (
                                        <img
                                            src={`https://image.tmdb.org/t/p/w500${similar.poster_path}`}
                                            loading="lazy"
                                            className="h-full w-full object-cover"
                                        />
                                    ) : (
                                        <PosterFallback iconSize={34} type="movie" />
                                    )
                                }
                            </div>
                            <span className="mt-2.5 block w-full truncate px-1 text-sm font-medium text-white/75 transition hover:text-cyan-100 cursor-pointer" title={similar.title}>
                                {similar.title}
                            </span>
                            <span className="mt-1 flex w-full items-center justify-between px-1 pb-2 text-[11px] text-white/35">
                                <span>
                                    {similar.release_date ? similar.release_date.slice(0, 4) : "Release date unknown"}
                                </span>

                                <span className="inline-flex items-center gap-1 text-cyan-100/80 cursor-pointer hover:text-cyan-100">
                                    {similar.library_id ? (
                                        <>
                                            <Film size={11} /> In library
                                        </>
                                    ) : (
                                        <>
                                            <ExternalLink size={11} /> TMDB
                                        </>
                                    )}
                                </span>
                            </span>
                        </div>
                    ))}
                    {!movieDetails?.similar?.length &&
                        <div className="col-span-full rounded-xl border border-dashed border-white/10 p-8 text-center text-xs text-white/35">
                            No similar movies available.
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

            {
                deleteAlertProps.open && (
                    <ConfirmationAlert
                        open={deleteAlertProps.open}
                        onOpenChange={deleteAlertProps.onOpenChange}
                        title="Delete review"
                        description="This review will be permanently removed from this movie."
                        actionLabel="Delete"
                        destructive
                        onAction={deleteAlertProps.onAction}
                    />
                )
            }
            {
                markMovieAlertProps.open && (
                    <ConfirmationAlert
                        open={markMovieAlertProps.open}
                        onOpenChange={markMovieAlertProps.onOpenChange}
                        title="Movie finished"
                        description="It seems that you have finished watching this movie. Do you want to add it to review it and log it?"
                        actionLabel="Review"
                        onAction={markMovieAlertProps.onAction}
                    />
                )
            }
            {
                continuePlayingAlertProps.open && (
                    <ConfirmationAlert
                        open={continuePlayingAlertProps.open}
                        onOpenChange={continuePlayingAlertProps.onOpenChange}
                        title="Continue watching?"
                        description={`Do you want to continue watching this movie from where you left off? (${formatSeconds(movie?.lastPlaytime || 0)})`}
                        actionLabel="Continue"
                        onAction={continuePlayingAlertProps.onAction}
                        secondaryAction={{
                            label: "Restart",
                            onSelect: continuePlayingAlertProps.onSecondaryAction
                        }}
                    />
                )
            }
            {
                openPosterSelection && (
                    <MoviePosterSelectionModal
                        open={openPosterSelection}
                        onOpenChange={setOpenPosterSelection}
                        movie={movie}
                        onClose={() => setOpenPosterSelection(false)}
                    />
                )
            }
            {
                openThumbnailSelection && movie && (
                    <ThumbnailSelectionModal
                        open={openThumbnailSelection}
                        onOpenChange={setOpenThumbnailSelection}
                        onClose={() => setOpenThumbnailSelection(false)}
                        media={movie}
                        type="movie"
                    />
                )
            }
            {
                openExtraSelection && movie && (
                    <MovieExtrasSelectionModal
                        open={openExtraSelection}
                        onOpenChange={setOpenExtraSelection}
                        movie={movie}
                    />
                )
            }
            {
                openBackgroundSelection && (
                    <MovieBackgroundSelectionModal
                        open={openBackgroundSelection}
                        onOpenChange={setOpenBackgroundSelection}
                        movie={movie}
                        onClose={() => setOpenBackgroundSelection(false)}
                    />
                )
            }
            {
                openSubtitleSearch && (
                    <SubtitlesSearchModal
                        open={openSubtitleSearch}
                        onOpenChange={setOpenSubtitleSearch}
                        media={movie}
                        type="movie"
                        onClose={() => setOpenSubtitleSearch(false)}
                    />
                )
            }
            {
                openSourcesList && (
                    <SourcesListModal
                        open={openSourcesList}
                        onOpenChange={setOpenSourcesList}
                        type="movie"
                        media={movie}
                    />
                )
            }
            {
                openLocalReview && (
                    <LocalReviewModal
                        open={openLocalReview}
                        onOpenChange={setOpenLocalReview}
                        media={movie}
                        type="movie"
                        review={selectedReview}
                        onClose={() => {
                            setOpenLocalReview(false)
                            setSelectedReview(undefined)
                        }}
                    />
                )
            }
        </div >
    );
};

export default MovieDetailsPage;

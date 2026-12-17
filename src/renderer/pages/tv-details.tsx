import PosterFallback from "#components/fallbacks/poster-fallback";
import { Button } from "#components/ui/button";
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuSeparator, ContextMenuTrigger } from "#components/ui/context-menu";
import { useAppContext } from "#hooks/common/usePageContext";
import DOMPurify from "dompurify";
import { useScrollToTop } from "#hooks/common/useScrollToTop";
import { useGetTvShowDetails } from "#hooks/services/tv/useGetTvShowDetails";
import { Genre } from "#types/movies";
import { formatDate, formatSeconds, getCountryName, getLanguageName, safeParse, showToast } from "#utils/common";
import { ArrowLeft, ArrowUp, CalendarDays, Clapperboard, ExternalLink, FilePlus2, FileText, Film, FolderOpen, Globe, HardDrive, Headphones, Image, Images, Languages, Link2, ListVideo, LoaderCircle, MonitorPlay, Pencil, Play, Plus, RefreshCcw, Star, Trash2, Tv, User, Users, Video } from "lucide-react";
import { ChangeEvent, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { DownloadSource, PlaybackResult, SubtitleFile } from "../../main/types/common";
import { buildSubtitleItems, calculateRating, DEFAULT_RESOLUTION, getExtension, mostFrequent, toLanguageItem } from "#utils/details";
import { Episode, Resolution } from "#types/common";
import { useAskAlert } from "#hooks/common/useAskAlert";
import { useResetTvShowProgress } from "#hooks/actions/tv/useResetTvShowProgress";
import { useGetTvShowLEpisodes } from "#hooks/services/tv/useGetTvShowLEpisodes";
import { useMarkTvShowEpisodeAsWatched } from "#hooks/actions/tv/useMarkTvShowEpisodeAsWatched";
import { useQueryClient } from "@tanstack/react-query";
import { useAddTvShowFolder } from "#hooks/actions/tv/useAddTvShowFolder";
import { Review } from "#types/history";
import { useDeleteLocalReview } from "#hooks/actions/history/useDeleteLocalReview";
import EpisodeCard from "#components/tv/episode-card";
import { useUpdateTvShowFiles } from "#hooks/actions/tv/useUpdateTvShowFiles";
import prettyBytes from "pretty-bytes";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "#components/ui/select";
import { useAddSubtitleFile } from "#hooks/actions/subtitles/useAddSubtitleFile";
import { TMDBMovieCrewMember } from "../../main/types/tmdb";
import ConfirmationAlert from "#components/modals/confirmation-alert";
import TvShowPosterSelectionModal from "#components/modals/tv/poster-selection";
import SourcesListModal from "#components/modals/movies/sources-list";
import ThumbnailSelectionModal from "#components/modals/tv/thumbnail-selection";
import LocalReviewModal from "#components/modals/local-review";
import TvShowBackgroundSelectionModal from "#components/modals/tv/background-selection";
import TvShowExtrasSelectionModal from "#components/modals/tv/extras-selection";

export default function TvDetailsPage() {
    const { config } = useAppContext();

    const { tvShowId } = useParams();
    const [searchParams] = useSearchParams();

    const { data: tvShowDetails, isLoading, error } = useGetTvShowDetails(tvShowId ? parseInt(tvShowId) : 0);

    const tvShow = tvShowDetails?.tvShow;

    const { genres, countries, torrents, links } = useMemo(() => {
        const genres = safeParse<Genre[]>(tvShow?.genres, []);
        const countries = safeParse<string[]>(tvShow?.countries, []).map(country => getCountryName(country) || country)

        const sources = safeParse<DownloadSource[]>(tvShow?.sources, []);
        const torrents = sources.filter((source) => source.type === "torrent");
        const links = sources.filter((source) => source.type === "link");

        return { genres, countries, torrents, links };
    }, [tvShow]);

    const { data: episodes, isLoading: isLoadingEpisodes } = useGetTvShowLEpisodes(tvShowId ? parseInt(tvShowId) : 0);

    const [audioLanguage, setAudioLanguage] = useState<string>("");
    const [subtitleLanguage, setSubtitleLanguage] = useState<string>("none");
    const [languagesAreSet, setLanguagesAreSet] = useState<boolean>(false);

    useEffect(() => {
        if (!tvShow) return;
        setSubtitleLanguage(tvShow.selectedSubtitleLanguage || "none");
        setAudioLanguage(tvShow.selectedAudioLanguage || "");
        setLanguagesAreSet(true);
    }, [tvShow?.id, tvShow?.selectedAudioLanguage, tvShow?.selectedSubtitleLanguage]);

    const mediaInfo = useMemo(() => {
        const available = (episodes ?? []).filter(ep => !!ep.filename);

        const seasons = tvShowDetails?.episodeGroups.map(season => ({
            ...season,
            episodes: episodes?.filter(ep => ep.groupId === season.id) || []
        })) || [];
        const allEpisodes = seasons.flatMap(season => season.episodes);

        const unionLanguages = (lists: (string | null | undefined)[]) =>
            [...new Set(lists.flatMap(list => safeParse<string[]>(list, [])))];

        const parsedAudio = unionLanguages(available.map(ep => ep.audioLanguages));
        const parsedSubtitle = unionLanguages(available.map(ep => ep.subtitleLanguages));
        const parsedSubtitleFiles = [...new Set(
            available.flatMap(ep => safeParse<SubtitleFile[]>(ep.subtitleFiles, []).map(file => file.language))
        )];

        return {
            seasons,
            allEpisodes,
            availableCount: available.length,
            filesize: available.reduce((acc, ep) => acc + (ep.filesize ?? 0), 0),
            extension: mostFrequent(available.map(ep => getExtension(ep.filename))),
            resolution: safeParse<Resolution>(mostFrequent(available.map(ep => ep.resolution || "{}")), DEFAULT_RESOLUTION),
            videoCodec: mostFrequent(available.map(ep => ep.videoCodec || "")),
            audioCodecs: safeParse<string[]>(mostFrequent(available.map(ep => ep.audioCodecs || "[]")), []),
            audioLanguagesItems: parsedAudio.map(toLanguageItem),
            subtitleLanguagesItems: buildSubtitleItems(parsedSubtitle, parsedSubtitleFiles),
        };
    }, [episodes, tvShow?.episodes, tvShowDetails?.episodeGroups]);

    const { seasons, allEpisodes, availableCount, filesize, extension, resolution, videoCodec, audioCodecs, audioLanguagesItems, subtitleLanguagesItems } = mediaInfo;

    const [playingEpisode, setPlayingEpisode] = useState<Episode | null>(null);
    const [finishedEpisode, setFinishedEpisode] = useState<Episode | null>(null);

    const [shouldPlay, setShouldPlay] = useState<boolean>(searchParams.get("play") === "true");

    const { ask: continuePlayingAsk, alertProps: continuePlayingAlertProps } = useAskAlert("continue", "restart");

    const [watchWithoutTracking, setWatchWithoutTracking] = useState(false);
    const watchWithoutTrackingRef = useRef(false);
    const updateWatchWithoutTracking = (value: boolean) => {
        watchWithoutTrackingRef.current = value;
        setWatchWithoutTracking(value);
    };

    const { ask: trackingAsk, alertProps: trackingAlertProps } = useAskAlert("mark-watched", "without-tracking");
    const { ask: resetAsk, alertProps: resetAlertProps } = useAskAlert("reset-progress", "without-tracking");

    const { mutateAsync: markEpisodeAsWatched, isPending: isMarkingEpisodeAsWatched } = useMarkTvShowEpisodeAsWatched();
    const { mutateAsync: resetTvShowProgress, isPending: isResettingTvShowProgress } = useResetTvShowProgress();

    const handleMarkEpisodesAsWatched = async (episodeIds: number[], tracking: boolean): Promise<boolean> => {
        if (!tvShow || !episodeIds.length) return true;

        try {
            for (const episodeId of episodeIds) {
                const result = await markEpisodeAsWatched({ tvShowId: tvShow.id, episodeId, tracking });
                if (!result.success) {
                    throw new Error(result.message || "Failed to mark episode as watched.");
                }
            }
            return true;
        } catch (error) {
            showToast({
                title: "Could not mark previous episodes as watched",
                message: error instanceof Error ? error.message : "An unexpected error occurred",
                type: "error",
            });
            return false;
        }
    };

    const handlePlayEpisode = async (episode: Episode, continuePlaying: boolean) => {
        if (!tvShow || !episodes) return;

        setPlayingEpisode(episode);
        setFinishedEpisode(null);

        try {
            const season = episode.groupId ? seasons.find(g => g.id === episode.groupId) : null;

            if (!season) throw new Error("Could not find the season of this episode.");

            const sortedSeasons = [...seasons].sort((a, b) => (a.number ?? 0) - (b.number ?? 0));
            const previousSeasons = sortedSeasons.filter(s => (s.number ?? 0) < (season.number ?? 0));

            const number = previousSeasons.reduce((acc, s) => acc + s.episodes.length, 0) + (episode.number ?? 0);
            const totalWatched = seasons.reduce((acc, s) => acc + s.episodesWatched, 0);

            let answer: string | null = null;

            if (episode.number != null) {
                if (number > totalWatched + 1) answer = await trackingAsk();
                else if (number <= totalWatched) answer = await resetAsk();

                if (answer === "cancel") {
                    setPlayingEpisode(null);
                    return;
                }
            }

            updateWatchWithoutTracking(answer === "without-tracking");

            if (answer === "mark-watched") {
                const byNumber = (a: Episode, b: Episode) => (a.number ?? 0) - (b.number ?? 0);

                const previousIds = previousSeasons.flatMap(s =>
                    [...s.episodes]
                        .filter(ep => ep.number != null && ep.number > s.episodesWatched)
                        .sort(byNumber)
                        .map(ep => ep.id)
                );

                const currentIds = [...season.episodes]
                    .filter(ep =>
                        ep.number != null &&
                        ep.number > season.episodesWatched &&
                        ep.number < episode.number!
                    )
                    .sort(byNumber)
                    .map(ep => ep.id);

                const ok = await handleMarkEpisodesAsWatched([...previousIds, ...currentIds], true);
                if (!ok) {
                    setPlayingEpisode(null);
                    return;
                }
            } else if (answer === "reset-progress") {
                await resetTvShowProgress({ tvShowId: tvShow.id, season: season.number!, episode: number });
            }

            const subtitleFile = safeParse<SubtitleFile[]>(episode.subtitleFiles, [])
                .find((file: SubtitleFile) => file.language === subtitleLanguage)?.file ?? null;

            const result = await window.electron.playTvShowEpisode(
                episode.id,
                subtitleFile || subtitleLanguage,
                audioLanguage,
                continuePlaying
            );

            if (!result.success) throw new Error(result.message || "Could not start playback.");
        } catch (error) {
            setPlayingEpisode(null);
            showToast({
                title: "Error playing episode",
                message: error instanceof Error ? error.message : "An unexpected error occurred",
                type: "error",
            });
        }
    };

    const { ask: markWatchedAsk, alertProps: markWatchedAlertProps } = useAskAlert("mark-watched");
    const { ask: resetProgressAsk, alertProps: resetProgressAlertProps } = useAskAlert("reset-progress");

    const handleChangeProgress = async (episode: Episode) => {
        if (!tvShow || !episodes) return;

        try {
            const season = episode.groupId ? seasons.find(g => g.id === episode.groupId) : null;
            if (!season || episode.number == null) return;

            const sortedSeasons = [...seasons].sort((a, b) => (a.number ?? 0) - (b.number ?? 0));
            const previousSeasons = sortedSeasons.filter(s => (s.number ?? 0) < (season.number ?? 0));

            const number = previousSeasons.reduce((acc, s) => acc + s.episodes.length, 0) + episode.number;
            const totalWatched = seasons.reduce((acc, s) => acc + s.episodesWatched, 0);

            const answer = number > totalWatched
                ? await markWatchedAsk()
                : await resetProgressAsk();

            if (answer === "cancel") return;

            if (answer === "mark-watched") {
                const byNumber = (a: Episode, b: Episode) => (a.number ?? 0) - (b.number ?? 0);

                const previousIds = previousSeasons.flatMap(s =>
                    [...s.episodes]
                        .filter(ep => ep.number != null && ep.number > s.episodesWatched)
                        .sort(byNumber)
                        .map(ep => ep.id)
                );

                const currentIds = [...season.episodes]
                    .filter(ep =>
                        ep.number != null &&
                        ep.number > season.episodesWatched &&
                        ep.number <= episode.number!
                    )
                    .sort(byNumber)
                    .map(ep => ep.id);

                const ids = [...previousIds, ...currentIds];

                if (ids.length === 0) return;

                const ok = await handleMarkEpisodesAsWatched(ids, true);
                if (!ok) return;
            } else if (answer === "reset-progress") {
                await resetTvShowProgress({ tvShowId: tvShow.id, season: season.number!, episode: number });
            }
        } catch (error) {
            showToast({
                title: "Error changing progress",
                message: error instanceof Error ? error.message : "An unexpected error occurred",
                type: "error",
            });
        }
    };

    const handleWatchTvShow = async () => {
        if (!tvShow || !episodes || !episodes.length || playingEpisode) return;

        const episodeToPlay = allEpisodes.find(ep => ep.number === tvShow.episodesWatched + 1 && !!ep.filename) ?? allEpisodes.find(ep => !!ep.filename);

        if (!episodeToPlay) {
            showToast({
                title: "No playable episode",
                message: "There are no episodes with a video file available.",
                type: "error",
            });
            return;
        }

        setPlayingEpisode(episodeToPlay);

        const answer = episodeToPlay.lastPlaytime && episodeToPlay.lastPlaytime > 0
            ? await continuePlayingAsk()
            : "restart";

        if (answer === "cancel") {
            setPlayingEpisode(null);
            return;
        }

        await handlePlayEpisode(episodeToPlay, answer === "continue");
    };

    const handleMarkEpisodeAsWatched = async (episodeId: number): Promise<boolean> => {
        if (!tvShow || !episodeId) return false;
        try {
            const result = await markEpisodeAsWatched({
                tvShowId: tvShow.id,
                episodeId,
                tracking: !watchWithoutTrackingRef.current,
            });
            showToast({
                title: "Episode marked as watched",
                message: result.message,
                type: result.success ? "success" : "error",
            });
            return result.success;
        } catch (error) {
            showToast({
                title: "Could not mark episode as watched",
                message: error instanceof Error ? error.message : "An unexpected error occurred",
                type: "error",
            });
            return false;
        }
    };

    const { ask: confirmMarkEpisodeAsk, alertProps: confirmMarkEpisodeAlertProps } = useAskAlert("mark-watched");
    const queryClient = useQueryClient();

    const isSeriesCompleted = (episode: Episode) => {
        if (!tvShow) return false;

        const totalEpisodes = tvShow.episodes ?? allEpisodes.length;

        const season = episode.groupId ? seasons.find(g => g.id === episode.groupId) : null;

        if (!season) return false;

        const previousSeasons = seasons.filter(s => (s.number ?? 0) < (season.number ?? 0));
        const number = previousSeasons.reduce((acc, s) => acc + s.episodes.length, 0) + (episode.number ?? 0);

        return totalEpisodes > 0 && number >= totalEpisodes;
    };

    useEffect(() => {
        return window.electron.tvShowEpisodeClosed(async (payload: PlaybackResult) => {
            const episode = playingEpisode;
            if (!episode) return;

            if (payload.finished) {
                const answer = await confirmMarkEpisodeAsk();

                if (answer === "mark-watched") {
                    const tracking = !watchWithoutTrackingRef.current;

                    setFinishedEpisode(episode);
                    const ok = await handleMarkEpisodeAsWatched(episode.id);

                    if (ok && tracking && isSeriesCompleted(episode)) setOpenLocalReview(true);
                }
            }

            setPlayingEpisode(null);
            queryClient.invalidateQueries({ queryKey: ["tvShowEpisodes", tvShow?.id] });
        });
    }, [tvShow, playingEpisode, seasons, allEpisodes]);

    useEffect(() => {
        if (!shouldPlay || !tvShow || isLoadingEpisodes || !episodes || !languagesAreSet) return;
        setShouldPlay(false);
        if (tvShow.folder) handleWatchTvShow();
    }, [shouldPlay, tvShow, episodes, isLoadingEpisodes, languagesAreSet]);

    const handleOpenFolder = async () => {
        if (!tvShow || !tvShow.folder) return;
        const result = await window.electron.openFolder("tv", tvShow.folder, (tvShow.root || undefined));
        if (!result.success) showToast({
            title: "Error opening folder",
            message: result.message,
            type: "error",
        });
    };

    const addTvShowFolder = useAddTvShowFolder();

    const handleAddTvShowFolder = async () => {
        if (!tvShow) return;
        const folder = await window.electron.selectDirectory("tv");
        if (!folder) {
            showToast({
                title: "Folder not selected",
                message: "No folder was selected or the selected folder is invalid.",
                type: "error",
            });
            return;
        }
        try {
            const result = await addTvShowFolder.mutateAsync({ tvShowId: tvShow.id, folderPath: folder });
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
            const result = await deleteReview.mutateAsync({ type: "tv", review });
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

    const [openExtraSelection, setOpenExtraSelection] = useState(false);

    const [episodeForThumbnailSelection, setEpisodeForThumbnailSelection] = useState<Episode | null>(null);

    const updateFiles = useUpdateTvShowFiles();

    const handleUpdateFiles = async () => {
        if (!tvShow || !tvShow.folder) return;
        try {
            const result = await updateFiles.mutateAsync({ tvShowId: tvShow.id });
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

    const tvShowMetadata = { filesize, extension, resolution, videoCodec, audioCodecs, audioLanguage, subtitleLanguage };

    const subtitleInputRef = useRef<HTMLInputElement>(null);

    const addSubtitleFile = useAddSubtitleFile();

    const handleAddSubtitleFile = async (file: File) => {
        if (!tvShow) return;
        try {
            const result = await addSubtitleFile.mutateAsync({ mediaId: tvShow.id, type: "tv", subtitleFile: file });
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

    const [openSourcesList, setOpenSourcesList] = useState(false);

    const navigate = useNavigate();

    const handleOpenSimilarTvShow = async (tmdbId: number, libraryId: number | null) => {
        if (libraryId) {
            navigate(`/movies/${libraryId}`);
        } else {
            const result = await window.electron.openExternalLink(`https://www.themoviedb.org/tv/${tmdbId}`);
            if (!result.success) showToast({ title: "Could not open movie", message: result.message, type: "error" });
        }
    };

    const scrollRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        scrollRef.current?.scrollTo({ top: 0, behavior: "auto" });
        window.scrollTo({ top: 0, behavior: "auto" });
    }, [tvShowId, isLoading]);

    const { handleScrollToTop } = useScrollToTop(scrollRef);

    if (isLoading) {
        return (
            <div className="flex h-full w-full flex-col items-center justify-center gap-3 text-white/55">
                <LoaderCircle size={26} className="animate-spin text-cyan-100/70" />
                <span className="text-xs tracking-wide">Loading…</span>
            </div>
        )
    }

    if (error || !tvShow) {
        return (
            <div className="mx-auto flex h-full w-full max-w-375 flex-col items-center justify-center gap-4 p-6 text-center">
                <div className="flex size-14 items-center justify-center rounded-2xl border border-white/10 bg-white/5 text-white/45">
                    <Tv size={24} />
                </div>
                <div>
                    <h1 className="text-lg font-medium text-white/85">
                        TV show not found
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
                    {tvShow.backdrop
                        ? <img src={tvShow.backdrop} className="absolute inset-0 -z-20 h-full w-full object-cover opacity-60" />
                        : <div className="absolute inset-0 -z-20 flex items-center justify-center bg-zinc-950/80" />
                    }
                    <div className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,rgba(9,9,11,0.96)_0%,rgba(9,9,11,0.78)_55%,rgba(9,9,11,0.42)_100%),linear-gradient(0deg,rgba(9,9,11,0.96)_0%,transparent_65%)]" />
                    <div className="relative flex justify-between min-h-140 flex-col md:min-h-155">
                        <nav className="flex items-center justify-between p-5 md:px-8 md:pt-7">
                            <Link to="/tv" className="inline-flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-white/60 transition hover:bg-white/8 hover:text-white">
                                <ArrowLeft size={16} /> Library
                            </Link>
                            <span className="flex items-center gap-2 text-[10px] font-medium uppercase tracking-[0.2em] text-white/35">
                                <Tv size={14} /> FRAME / TV SHOWS
                            </span>
                        </nav>
                        <div className="grid items-start grid-cols-12 gap-8 px-5 pb-8 pt-10 md:gap-10 md:px-10 md:pb-12">
                            <ContextMenu open={openPosterMenu} onOpenChange={setOpenPosterMenu}>
                                <ContextMenuTrigger className="col-span-3 overflow-hidden rounded-2xl border border-white/15 bg-white/5 shadow-2xl shadow-black/50 w-full">
                                    <div >
                                        <div className="aspect-2/3">
                                            {tvShow.poster
                                                ? <img src={tvShow.poster} className="h-full w-full object-cover" />
                                                : <PosterFallback iconSize={42} type="tv" />
                                            }
                                        </div>
                                    </div>
                                </ContextMenuTrigger>
                                <ContextMenuContent className="min-w-48 rounded-xl border-white/10 bg-black/70 p-1 text-white shadow-2xl backdrop-blur-xl">
                                    <ContextMenuItem
                                        className="rounded-lg px-2 py-1 text-sm font-light data-highlighted:bg-white/10 data-highlighted:text-white"
                                        onClick={() => setOpenPosterSelection(true)}
                                    >
                                        <Image size={14} /> Change TV show poster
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
                                        {tvShow.title}
                                    </h1>
                                    {tvShow.originalTitle && tvShow.originalTitle.toLowerCase() !== (tvShow.title || tvShow.folder || "").toLowerCase() && (
                                        <span className="text-sm leading-normal text-white/40 md:text-base">
                                            ({tvShow.originalTitle})
                                        </span>
                                    )}
                                </div>
                                <p className="mt-3 max-w-2xl text-sm text-white/60 font-semibold">{tvShow.tagline}</p>
                                <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-white/50">
                                    <span className="flex items-center gap-1.5">
                                        <Tv size={14} />{tvShow.seasons ? `${tvShow.seasons} seasons` : "Unknown"}
                                    </span>
                                    <span className="flex items-center gap-1.5">
                                        <MonitorPlay size={14} />{tvShow.episodes ? `${tvShow.episodes} episodes` : "Unknown"}
                                    </span>
                                    <span className="flex items-center gap-1.5">
                                        <CalendarDays size={14} /> {formatDate(tvShow.releaseDate)}
                                    </span>
                                    <span className="flex items-center gap-1.5">
                                        <Languages size={14} />{tvShow?.originalLanguage && getLanguageName(tvShow.originalLanguage) || "Unknown"}
                                    </span>
                                    <span className="flex items-center gap-1.5">
                                        <Globe size={14} />{countries.length > 0 ? countries.join(", ") : "Unknown"}
                                    </span>
                                </div>
                                <p className="mt-6 max-w-3xl text-sm leading-7 text-white/65 md:text-base">{tvShow.overview}</p>
                                <div className="mt-7 flex flex-wrap gap-3">
                                    <Button
                                        type="button"
                                        className={`h-11 gap-2 rounded-xl px-5 text-zinc-950 cursor-pointer bg-cyan-100 hover:bg-cyan-50 hover:text-zinc-950`}
                                        disabled={!tvShow.folder || !!playingEpisode}
                                        onClick={handleWatchTvShow}
                                    >
                                        <Play size={16} fill="currentColor" /> {!tvShow.folder
                                            ? "No folder"
                                            : playingEpisode
                                                ? "Watching..."
                                                : tvShow.episodesWatched === 0
                                                    ? "Start watching"
                                                    : tvShow.status === "dropped"
                                                        ? "Retake series"
                                                        : tvShow.status === "completed"
                                                            ? "Start rewatch"
                                                            : "Continue watching"
                                        }
                                    </Button>
                                    {tvShow.folder ? (
                                        <Button
                                            onClick={handleOpenFolder}
                                            type="button" variant="ghost"
                                            className="h-11 cursor-pointer gap-2 rounded-xl border border-white/15 bg-white/5 px-4 text-white/75 hover:bg-white/10 hover:text-white"
                                        >
                                            <FolderOpen size={16} />Open folder
                                        </Button>
                                    ) : (
                                        <Button
                                            onClick={handleAddTvShowFolder}
                                            type="button" variant="ghost"
                                            className="h-11 cursor-pointer gap-2 rounded-xl border border-white/15 bg-white/5 px-4 text-white/75 hover:bg-white/10 hover:text-white"
                                        >
                                            <FolderOpen size={16} />Select folder
                                        </Button>
                                    )}
                                    <div className="flex h-11 items-center overflow-hidden rounded-xl border border-emerald-200/15 bg-emerald-300/5">
                                        {tvShow?.rating ? (
                                            <div className="flex h-full items-center gap-2 border-r border-emerald-200/10 px-3">
                                                <Star size={14} fill="currentColor" className="text-amber-100/80" />
                                                <span className="text-sm font-medium tabular-nums text-white/80">{calculateRating(tvShow.rating, config?.tvPreferences.ratingSystem || "over5")}</span>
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
                                            type="button" variant="ghost"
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
            <div className="grid items-stretch gap-6 py-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:auto-rows-min">
                <section className={`rounded-2xl border border-white/8 bg-linear-to-br from-white/4.5 to-black/20 p-5 shadow-xl md:p-6 lg:col-start-1 lg:row-start-1`}>
                    <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-white/8 pb-4">
                        <div>
                            <h2 className="flex items-center gap-2 text-sm font-medium uppercase tracking-[.15em] text-white/70">
                                <ListVideo size={15} className="text-cyan-100/70" /> Episodes list
                            </h2>
                            <p className="mt-1 text-[11px] text-white/35">
                                {tvShow.episodes} episodes
                            </p>
                        </div>
                        {!isLoadingEpisodes && (
                            <div className="flex shrink-0 items-center gap-2">
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => setOpenExtraSelection(true)}
                                    className="h-8 gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2.5 text-[11px] text-white/65 hover:bg-white/10 hover:text-white"
                                >
                                    <Plus size={13} /> Add extras
                                </Button>
                            </div>
                        )}
                    </div>
                    {isLoadingEpisodes ? (
                        <div className="flex h-170 flex-col items-center justify-center gap-3 rounded-2xl border border-white/8 bg-white/2.5 text-center">
                            <LoaderCircle size={20} className="animate-spin text-cyan-100/65" />
                            <p className="text-xs text-white/45">Loading episodes...</p>
                        </div>
                    ) : (
                        <div className="soft-scrollbar max-h-170 space-y-2 overflow-y-auto pr-1">
                            {seasons.map((season) => (
                                <div key={season.id}>
                                    <div className="flex items-center gap-3 py-2">
                                        <div className="h-px flex-1 bg-violet-200/15" />
                                        <span className="shrink-0 text-[10px] font-medium uppercase tracking-[.14em] text-violet-100/65">
                                            {season.title}
                                        </span>
                                        <div className="h-px flex-1 bg-violet-200/15" />
                                    </div>
                                    <div className="space-y-2">
                                        {season.episodes.sort((a, b) => (a.number || 0) - (b.number || 0)).map((episode) => {
                                            const previousSeasons = seasons.filter(s => (s.number ?? 0) < (season.number ?? 0));
                                            const number = previousSeasons.reduce((acc, s) => acc + s.episodes.length, 0) + (episode.number ?? 0);
                                            const watched = seasons.reduce((acc, s) => acc + s.episodesWatched, 0);
                                            return (
                                                <EpisodeCard
                                                    key={episode.id}
                                                    episode={episode}
                                                    type="tv"
                                                    media={tvShow}
                                                    metadata={tvShowMetadata}
                                                    onThumbnailSelect={() => setEpisodeForThumbnailSelection(episode)}
                                                    playButton={
                                                        <Button
                                                            variant="ghost" size="icon"
                                                            title="Play episode"
                                                            onClick={() => handlePlayEpisode(episode, false)}
                                                            disabled={!!playingEpisode || isMarkingEpisodeAsWatched || isResettingTvShowProgress}
                                                            className="size-8 shrink-0 text-white/50 hover:bg-white/10 hover:text-white"
                                                        >
                                                            {playingEpisode?.id === episode.id || (isMarkingEpisodeAsWatched && finishedEpisode?.id === episode.id)
                                                                ? <LoaderCircle size={13} className="animate-spin" />
                                                                : <Play size={13} />
                                                            }
                                                        </Button>
                                                    }
                                                    progressOption={
                                                        <>
                                                            {number !== watched && (
                                                                <>
                                                                    <ContextMenuSeparator className="bg-white/10" />
                                                                    <ContextMenuItem
                                                                        className="rounded-lg px-2 py-1 text-sm font-light data-highlighted:bg-white/10 data-highlighted:text-white"
                                                                        onClick={() => handleChangeProgress(episode)}
                                                                    >
                                                                        <ListVideo size={13} /> {number < watched ? "Reset progress" : "Mark as watched"}
                                                                    </ContextMenuItem>
                                                                </>
                                                            )}
                                                        </>
                                                    }
                                                />
                                            )
                                        })}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </section>
                <aside className="rounded-2xl border border-white/8 bg-linear-to-br from-white/4.5 to-black/20 p-5 lg:col-start-2 lg:row-start-1">
                    <div>
                        <div className="mb-3 flex items-center justify-between gap-2">
                            <h3 className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-white/55">
                                <HardDrive size={14} className="text-cyan-100/70" /> Video metadata
                            </h3>
                            {tvShow.folder && (
                                <Button
                                    type="button"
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
                        {[
                            [HardDrive, "Filesize", !filesize ? "No data" : `${prettyBytes(filesize)} (${availableCount} of ${episodes?.length} eps)`],
                            [Video, "Resolution", resolution.tag === 'unknown' ? "No data" : `${resolution.tag} (${resolution.width} × ${resolution.height})`],
                            [Clapperboard, "Video codec", videoCodec ?? "No data"],
                            [Headphones, "Audio codec", audioCodecs.length ? audioCodecs.join(", ") : "No data"],
                        ].map(([Icon, label, value]) =>
                            <div key={label as string} className="mb-2 flex items-center gap-3 rounded-xl border border-white/8 bg-white/3 p-3">
                                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-cyan-100/10 bg-cyan-100/5 text-cyan-100/65">
                                    <Icon size={15} />
                                </span>
                                <span className="min-w-0">
                                    <span className="block text-[9px] uppercase tracking-wider text-white/35">
                                        {label as string}
                                    </span>
                                    <span className="mt-1 block truncate text-xs text-white/75">
                                        {value as string}
                                    </span>
                                </span>
                            </div>
                        )}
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
                                    disabled={audioLanguagesItems.length === 0}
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
                                            : "no subtitles"
                                        }
                                    </div>
                                </div>
                                <Select
                                    value={subtitleLanguage}
                                    onValueChange={(value) => setSubtitleLanguage(value ?? "")}
                                    disabled={!tvShow.folder || subtitleLanguagesItems.length <= 1}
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
                            <div className="w-full">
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
                                    type="button" variant="ghost" size="sm"
                                    className="cursor-pointer h-8 w-full justify-center gap-1.5 rounded-lg border border-white/8 px-2 text-[11px] text-white/50"
                                    onClick={() => subtitleInputRef.current?.click()}
                                    disabled={!tvShow.folder}
                                >
                                    <FilePlus2 size={13} />
                                    Add subtitle file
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
                        {tvShowDetails?.cast?.length ?? 0} performers
                    </span>
                </div>
                <div className="soft-scrollbar max-h-112.5 overflow-y-auto pr-1">
                    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                        {(tvShowDetails?.cast ?? []).map((person) => (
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
                        {!tvShowDetails?.cast?.length &&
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
                        {tvShowDetails?.crew?.length ?? 0} crew members
                    </span>
                </div>
                <div className="soft-scrollbar max-h-112.5 overflow-y-auto pr-1">
                    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                        {(tvShowDetails?.crew ?? []).map((person, index) => (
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
                        {!tvShowDetails?.crew?.length &&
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
                    <span className="text-xs text-white/30">{tvShowDetails?.reviews?.length ?? 0} community reviews</span>
                </div>
                {!!tvShowDetails?.myReviews?.length &&
                    <div className="mb-4 space-y-3">
                        {tvShowDetails.myReviews.map((review) => (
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
                                        <Button
                                            type="button" variant="ghost" size="icon-lg"
                                            title="Edit review"
                                            className="size-9 rounded-lg text-white/35 hover:bg-cyan-400/10 hover:text-cyan-200"
                                            onClick={() => handleEditReview(review)}
                                        >
                                            <Pencil size={16} />
                                        </Button>
                                        <Button
                                            type="button" variant="ghost" size="icon-lg"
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
                <div className="soft-scrollbar max-h-112.5 overflow-y-auto pr-1">
                    <div className="grid gap-3 md:grid-cols-2">
                        {(tvShowDetails?.reviews ?? []).slice(0, 6).map((review) => (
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
                        {!tvShowDetails?.reviews?.length && !tvShowDetails?.myReviews?.length &&
                            <div className="col-span-full rounded-xl border border-dashed border-white/10 p-8 text-center text-xs text-white/35">
                                No reviews available yet.
                            </div>
                        }
                    </div>
                </div>
            </section>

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
                        {tvShowDetails?.gallery?.length ?? 0} images
                    </span>
                </div>
                {tvShowDetails?.gallery?.length
                    ? (
                        <div className="soft-scrollbar flex gap-3 overflow-x-auto pb-3">
                            {tvShowDetails.gallery.map((image, index) => (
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
                        <h2 className="mt-1 text-lg font-light text-white/85">Similar TV shows</h2>
                    </div>
                    <span className="text-xs text-white/30">You may also like</span>
                </div>
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
                    {(tvShowDetails?.similar ?? []).map((similar) => (
                        <div
                            key={similar.id}
                            onClick={() => handleOpenSimilarTvShow(similar.id, similar.library_id)}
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
                            <span className="mt-2.5 block w-full truncate px-1 text-sm font-medium text-white/75 transition hover:text-cyan-100 cursor-pointer" title={similar.name}>
                                {similar.name}
                            </span>
                            <span className="mt-1 flex w-full items-center justify-between px-1 pb-2 text-[11px] text-white/35">
                                <span>
                                    {similar.first_air_date ? similar.first_air_date.slice(0, 4) : "Release date unknown"}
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
                    {!tvShowDetails?.similar?.length &&
                        <div className="col-span-full rounded-xl border border-dashed border-white/10 p-8 text-center text-xs text-white/35">
                            No similar movies available.
                        </div>
                    }
                </div>
            </section>
            <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={handleScrollToTop}
                className="cursor-pointer absolute bottom-5 right-5 z-20 h-10 w-10 rounded-full border border-white/15 bg-zinc-900/90 text-white/70 shadow-xl backdrop-blur hover:bg-white/15 hover:text-white md:bottom-7 md:right-7"
            >
                <ArrowUp size={16} />
            </Button>
            {deleteAlertProps.open && (
                <ConfirmationAlert
                    open={deleteAlertProps.open}
                    onOpenChange={deleteAlertProps.onOpenChange}
                    title="Delete review"
                    description="This review will be permanently removed from this TV show."
                    actionLabel="Delete"
                    destructive
                    onAction={deleteAlertProps.onAction}
                />
            )}
            {continuePlayingAlertProps.open && (
                <ConfirmationAlert
                    open={continuePlayingAlertProps.open}
                    onOpenChange={continuePlayingAlertProps.onOpenChange}
                    title="Continue watching?"
                    description={`Do you want to continue watching this episode from where you left off? (${formatSeconds(playingEpisode?.lastPlaytime || 0)})`}
                    actionLabel="Continue"
                    onAction={continuePlayingAlertProps.onAction}
                    secondaryAction={{
                        label: "Restart",
                        onSelect: continuePlayingAlertProps.onSecondaryAction
                    }}
                />
            )}
            {trackingAlertProps.open && (
                <ConfirmationAlert
                    open={trackingAlertProps.open}
                    onOpenChange={(open) => { if (!open) trackingAlertProps.onOpenChange(false); }}
                    title="Skipping ahead"
                    description="You didn't finish the previous episodes. Do you want to mark them as watched or watch this episode without tracking?"
                    actionLabel="Mark as watched"
                    onAction={() => {
                        trackingAlertProps.onAction()
                    }}
                    secondaryAction={{
                        label: "Watch without tracking",
                        onSelect: () => {
                            trackingAlertProps.onSecondaryAction();
                        }
                    }}
                />
            )}
            {resetAlertProps.open && (
                <ConfirmationAlert
                    open={resetAlertProps.open}
                    onOpenChange={(open) => { if (!open) resetAlertProps.onOpenChange(false); }}
                    title="Episode already finished"
                    description="You already finished this episode. Do you want to reset the progress or watch this episode without tracking?"
                    actionLabel="Reset progress"
                    onAction={() => {
                        resetAlertProps.onAction()
                    }}
                    secondaryAction={{
                        label: "Watch without tracking",
                        onSelect: () => {
                            resetAlertProps.onSecondaryAction();
                        }
                    }}
                />
            )}
            {markWatchedAlertProps.open && (
                <ConfirmationAlert
                    open={markWatchedAlertProps.open}
                    onOpenChange={(open) => { if (!open) markWatchedAlertProps.onOpenChange(false); }}
                    title="Marking episode as watched"
                    description="You didn't finish the previous episodes. This will mark all previous episodes as watched."
                    actionLabel="Mark as watched"
                    onAction={() => {
                        markWatchedAlertProps.onAction()
                    }}
                />
            )}
            {resetProgressAlertProps.open && (
                <ConfirmationAlert
                    open={resetProgressAlertProps.open}
                    onOpenChange={(open) => { if (!open) resetProgressAlertProps.onOpenChange(false); }}
                    title="Resetting episode progress"
                    description="Do you want to reset the series progress to this episode?"
                    actionLabel="Reset progress"
                    onAction={() => {
                        resetProgressAlertProps.onAction()
                    }}
                />
            )}
            {confirmMarkEpisodeAlertProps.open && (
                <ConfirmationAlert
                    open={confirmMarkEpisodeAlertProps.open}
                    onOpenChange={(open) => { if (!open) confirmMarkEpisodeAlertProps.onOpenChange(false); }}
                    title="Episode finished"
                    description={watchWithoutTracking
                        ? "Mark this episode as watched?"
                        : "Mark this episode as watched and update your progress?"
                    }
                    actionLabel="Confirm"
                    onAction={confirmMarkEpisodeAlertProps.onAction}
                />
            )}
            {openPosterSelection && (
                <TvShowPosterSelectionModal
                    open={openPosterSelection}
                    onOpenChange={setOpenPosterSelection}
                    tvShow={tvShow}
                    onClose={() => setOpenPosterSelection(false)}
                />
            )}
            {openExtraSelection && (
                <TvShowExtrasSelectionModal
                    open={openExtraSelection}
                    onOpenChange={setOpenExtraSelection}
                    tvShow={tvShow}
                />
            )}
            {openBackgroundSelection && (
                <TvShowBackgroundSelectionModal
                    open={openBackgroundSelection}
                    onOpenChange={setOpenBackgroundSelection}
                    tvShow={tvShow}
                    onClose={() => setOpenBackgroundSelection(false)}
                />
            )}
            {openSourcesList && (
                <SourcesListModal
                    open={openSourcesList}
                    onOpenChange={setOpenSourcesList}
                    type="tv"
                    media={tvShow}
                />
            )}
            {episodeForThumbnailSelection && (
                <ThumbnailSelectionModal
                    open={!!episodeForThumbnailSelection}
                    onOpenChange={(open) => { if (!open) setEpisodeForThumbnailSelection(null); }}
                    type="tv"
                    media={tvShow}
                    episode={episodeForThumbnailSelection}
                    onClose={() => setEpisodeForThumbnailSelection(null)}
                />
            )}
            {openLocalReview && (
                <LocalReviewModal
                    open={openLocalReview}
                    onOpenChange={setOpenLocalReview}
                    media={tvShow}
                    type="tv"
                    review={selectedReview}
                    onClose={() => {
                        setOpenLocalReview(false)
                        setSelectedReview(undefined)
                    }}
                />
            )}
        </div>
    );
}

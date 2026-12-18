import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { ArrowLeft, CalendarDays, Clock3, Clapperboard, Image, Play, Star, Users, ListVideo, FolderOpen, FilePlus2, FileText, Sparkles, BriefcaseBusiness, HardDrive, MonitorPlay, Languages, Video, Link2, LoaderCircle, ExternalLink, ArrowUp, Headphones, RefreshCcw, Mic2, Pencil, Trash2, Plus, Film } from "lucide-react";
import { Button } from "#components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "#components/ui/select";
import { ChangeEvent, useEffect, useMemo, useRef, useState } from "react";
import { useAppContext } from "#hooks/common/usePageContext";
import { useGetAnimeDetails } from "#hooks/services/anime/useGetAnimeDetails";
import { useScrollToTop } from "#hooks/common/useScrollToTop";
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuSeparator, ContextMenuTrigger } from "#components/ui/context-menu";
import PosterFallback from "#components/fallbacks/poster-fallback";
import { formatDate, formatDateShort, formatMinutes, formatSeconds, safeParse, showToast } from "#utils/common";
import DOMPurify from "dompurify";
import AnimePosterSelectionModal from "#components/modals/anime/poster-selection";
import AnimeBackgroundSelectionModal from "#components/modals/anime/background-selection";
import AnimeEpisodeSourceSelectionModal from "#components/modals/anime/episode-source-selection";
import { ANIME_SEASONS_LABELS } from "#utils/constants";
import ConfirmationAlert from "#components/modals/confirmation-alert";
import { DownloadSource, PlaybackResult, SubtitleFile } from "../../main/types/common";
import { useMarkAnimeEpisodeAsWatched } from "#hooks/actions/anime/useMarkAnimeEpisodeAsWatched";
import { useAnilistSession } from "#hooks/services/config/useAnilistSession";
import { useGetAnimeEpisodes } from "#hooks/services/anime/useGetAnimeEpisodes";
import prettyBytes from "pretty-bytes";
import { AnilistCharacter, AnilistCrew, AnilistRecommendation, AnilistReview } from "../../main/types/anilist";
import { useAskAlert } from "#hooks/common/useAskAlert";
import { useQueryClient } from "@tanstack/react-query";
import { useUpdateAnimeFiles } from "#hooks/actions/anime/useUpdateAnimeFiles";
import { buildSubtitleItems, calculateRating, DEFAULT_RESOLUTION, getExtension, mostFrequent, toLanguageItem } from "#utils/details";
import { Episode, Resolution } from "#types/common";
import { useAddSubtitleFile } from "#hooks/actions/subtitles/useAddSubtitleFile";
import ThumbnailSelectionModal from "#components/modals/tv/thumbnail-selection";
import EpisodeCard from "#components/tv/episode-card";
import { useAddAnimeFolder } from "#hooks/actions/anime/useAddAnimeFolder";
import LocalReviewModal from "#components/modals/local-review";
import { Review } from "#types/history";
import { useDeleteLocalReview } from "#hooks/actions/history/useDeleteLocalReview";
import { useResetAnimeProgress } from "#hooks/actions/anime/useResetAnimeProgress";
import AnimeExtrasSelectionModal from "#components/modals/anime/extras-selection";
import SourcesListModal from "#components/modals/sources-list";

const AnimeDetailsPage = () => {
    const { config } = useAppContext();

    const { animeId } = useParams();
    const [searchParams] = useSearchParams();

    const { data: animeDetails, isLoading, error } = useGetAnimeDetails(parseInt(animeId || "0"));

    const anime = animeDetails?.anime;

    const { isMovie, season, genres, studios, torrents, links } = useMemo(() => {
        const isMovie = anime?.format && anime.format === "MOVIE";
        const season = anime?.season && anime.seasonYear ? `${ANIME_SEASONS_LABELS[anime.season]} ${anime.seasonYear}` : "Unknown";
        const genres = safeParse<string[]>(anime?.genres, []);
        const studios = safeParse<string[]>(anime?.studios, []);
        const sources = safeParse<DownloadSource[]>(anime?.sources, []);

        const torrents = sources.filter((source) => source.type === "torrent");
        const links = sources.filter((source) => source.type === "link");

        return { isMovie, season, genres, studios, torrents, links };
    }, [anime]);

    const { data: episodes, isLoading: isLoadingEpisodes } = useGetAnimeEpisodes(animeId ? parseInt(animeId) : 0);

    const [audioLanguage, setAudioLanguage] = useState<string>("");
    const [subtitleLanguage, setSubtitleLanguage] = useState<string>("none");
    const [languagesAreSet, setLanguagesAreSet] = useState<boolean>(false);

    useEffect(() => {
        if (!anime) return;
        setSubtitleLanguage(anime.selectedSubtitleLanguage || "none");
        setAudioLanguage(anime.selectedAudioLanguage || "");
        setLanguagesAreSet(true);
    }, [anime?.id, anime?.selectedAudioLanguage, anime?.selectedSubtitleLanguage]);

    const mediaInfo = useMemo(() => {
        const mainEpisodes = episodes?.filter(ep => !ep.groupId) || [];
        const available = (episodes ?? []).filter(ep => !!ep.filename);

        const movieEpisode = isMovie ? available.find(ep => !ep.groupId) : undefined;
        const movieProgress = movieEpisode && anime?.duration && anime.duration > 0 && movieEpisode.lastPlaytime
            ? Math.min(100, Math.round(((movieEpisode.lastPlaytime / 60) / anime.duration) * 100))
            : 0;

        const episodeGroups = animeDetails?.episodeGroups.map(group => ({
            ...group,
            episodes: episodes?.filter(ep => ep.groupId === group.id) || []
        })) || [];

        const unionLanguages = (lists: (string | null | undefined)[]) =>
            [...new Set(lists.flatMap(list => safeParse<string[]>(list, [])))];

        const parsedAudio = unionLanguages(available.map(ep => ep.audioLanguages));
        const parsedSubtitle = unionLanguages(available.map(ep => ep.subtitleLanguages));
        const parsedSubtitleFiles = [...new Set(
            available.flatMap(ep => safeParse<SubtitleFile[]>(ep.subtitleFiles, []).map(file => file.language))
        )];

        return {
            movieEpisode,
            mainEpisodes,
            episodeGroups,
            movieProgress,
            availableCount: available.length,
            filesize: available.reduce((acc, ep) => acc + (ep.filesize ?? 0), 0),
            extension: mostFrequent(available.map(ep => getExtension(ep.filename))),
            resolution: safeParse<Resolution>(mostFrequent(available.map(ep => ep.resolution || "{}")), DEFAULT_RESOLUTION),
            videoCodec: mostFrequent(available.map(ep => ep.videoCodec || "")),
            audioCodecs: safeParse<string[]>(mostFrequent(available.map(ep => ep.audioCodecs || "[]")), []),
            audioLanguagesItems: parsedAudio.map(toLanguageItem),
            subtitleLanguagesItems: buildSubtitleItems(parsedSubtitle, parsedSubtitleFiles),
            hasEpisodeListMismatch: !isMovie && (episodes?.length === 0 || (anime?.episodes != null && anime.episodes !== mainEpisodes.length)),
        };
    }, [episodes, isMovie, anime?.episodes, anime?.duration, animeDetails?.episodeGroups]);

    const { movieEpisode, mainEpisodes, episodeGroups, movieProgress, filesize, extension, resolution, availableCount, videoCodec, audioCodecs, audioLanguagesItems, subtitleLanguagesItems, hasEpisodeListMismatch } = mediaInfo;

    const [playingEpisode, setPlayingEpisode] = useState<Episode | null>(null);
    const [finishedEpisode, setFinishedEpisode] = useState<Episode | null>(null);

    const [shouldPlay, setShouldPlay] = useState<boolean>(searchParams.get("play") === "true");

    const { username } = useAnilistSession();

    const { ask: continuePlayingAsk, alertProps: continuePlayingAlertProps } = useAskAlert("continue", "restart");

    const [watchWithoutTracking, setWatchWithoutTracking] = useState(false);
    const watchWithoutTrackingRef = useRef(false);
    const updateWatchWithoutTracking = (value: boolean) => {
        watchWithoutTrackingRef.current = value;
        setWatchWithoutTracking(value);
    };

    const { ask: trackingAsk, alertProps: trackingAlertProps } = useAskAlert("mark-watched", "without-tracking");
    const { ask: resetAsk, alertProps: resetAlertProps } = useAskAlert("reset-progress", "without-tracking");

    const { mutateAsync: markEpisodeAsWatched, isPending: isMarkingEpisodeAsWatched } = useMarkAnimeEpisodeAsWatched();
    const { mutateAsync: resetAnimeProgress, isPending: isResettingAnimeProgress } = useResetAnimeProgress();

    const handleMarkEpisodesAsWatched = async (episodeIds: number[], tracking: boolean): Promise<boolean> => {
        if (!anime || !episodeIds.length) return true;

        try {
            for (const episodeId of episodeIds) {
                const result = await markEpisodeAsWatched({ animeId: anime.id, episodeId, tracking });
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
        if (!anime || !episodes) return;

        setPlayingEpisode(episode);
        setFinishedEpisode(null);

        try {
            const number = episode.number ?? 0;
            const group = episode.groupId ? episodeGroups.find(g => g.id === episode.groupId) : null;
            const watched = group ? group.episodesWatched : anime.episodesWatched;

            let answer: string | null = null;

            if (!isMovie && episode.number != null) {
                if (number > watched + 1) answer = await trackingAsk();
                else if (number <= watched) answer = await resetAsk();

                if (answer === "cancel") {
                    setPlayingEpisode(null);
                    return;
                }
            }

            updateWatchWithoutTracking(answer === "without-tracking");

            if (answer === "mark-watched") {
                const scope = group ? group.episodes : mainEpisodes;
                const ids = [...scope]
                    .filter(ep => ep.number != null && ep.number > watched && ep.number < number)
                    .sort((a, b) => (a.number ?? 0) - (b.number ?? 0))
                    .map(ep => ep.id);

                if (ids.length > 0) {
                    const ok = await handleMarkEpisodesAsWatched(ids, true);
                    if (!ok) {
                        setPlayingEpisode(null);
                        return;
                    }
                }
            } else if (answer === "reset-progress") {
                await resetAnimeProgress({ animeId: anime.id, episode: number, groupId: episode.groupId || 0 });
            }

            const subtitleFile = safeParse<SubtitleFile[]>(episode.subtitleFiles, [])
                .find((file: SubtitleFile) => file.language === subtitleLanguage)?.file ?? null;

            const result = await window.electron.playAnimeEpisode(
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
        if (!anime || !episodes) return;

        try {
            if (isMovie) return;

            if (episode.number == null) {
                showToast({
                    title: "Episode has no number",
                    message: "Set an episode number before changing your progress.",
                    type: "error",
                });
                return;
            }

            const number = episode.number;
            const group = episode.groupId ? episodeGroups.find(g => g.id === episode.groupId) : null;
            const watched = group ? group.episodesWatched : anime.episodesWatched;

            if (number === watched) return;

            if (number > watched) {
                const answer = await markWatchedAsk();
                if (answer !== "mark-watched") return;

                const scope = group ? group.episodes : mainEpisodes;
                const ids = [...scope]
                    .filter(ep => ep.number != null && ep.number > watched && ep.number <= number)
                    .sort((a, b) => (a.number ?? 0) - (b.number ?? 0))
                    .map(ep => ep.id);

                if (ids.length === 0) return;

                await handleMarkEpisodesAsWatched(ids, true);
            } else {
                const answer = await resetProgressAsk();
                if (answer !== "reset-progress") return;

                await resetAnimeProgress({ animeId: anime.id, episode: number, groupId: episode.groupId || 0 });
            }
        } catch (error) {
            showToast({
                title: "Error changing progress",
                message: error instanceof Error ? error.message : "An unexpected error occurred",
                type: "error",
            });
        }
    };

    const handleWatchAnime = async () => {
        if (!anime || !episodes || !episodes.length || playingEpisode) return;

        const episodeToPlay = isMovie
            ? movieEpisode
            : mainEpisodes.find(ep => ep.number === anime.episodesWatched + 1 && !!ep.filename) ?? mainEpisodes.find(ep => !!ep.filename);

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
        if (!anime || !episodeId) return false;
        try {
            const result = await markEpisodeAsWatched({
                animeId: anime.id,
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
        if (!anime) return false;
        if (isMovie) return true;

        const group = episode.groupId ? episodeGroups.find(g => g.id === episode.groupId) : null;
        const totalEpisodes = group
            ? group.episodes.length
            : (anime.episodes ?? mainEpisodes.length);

        return totalEpisodes > 0 && (episode.number ?? 0) >= totalEpisodes;
    };

    useEffect(() => {
        return window.electron.animeEpisodeClosed(async (payload: PlaybackResult) => {
            const episode = playingEpisode;
            if (!episode) return;

            if (payload.finished) {
                const answer = await confirmMarkEpisodeAsk();

                if (answer === "mark-watched") {
                    const tracking = !watchWithoutTrackingRef.current;

                    setFinishedEpisode(episode);
                    const ok = await handleMarkEpisodeAsWatched(episode.id);

                    if (ok && tracking && isSeriesCompleted(episode)) {
                        setReviewAnilistId(anime?.anilistId || null);
                        setOpenLocalReview(true);
                    }
                }
            }

            setPlayingEpisode(null);
            queryClient.invalidateQueries({ queryKey: ["animeEpisodes", anime?.id] });
        });
    }, [anime, playingEpisode, episodeGroups, mainEpisodes]);

    useEffect(() => {
        if (!shouldPlay || !anime || isLoadingEpisodes || !episodes || !languagesAreSet) return;
        setShouldPlay(false);
        if (anime.folder) handleWatchAnime();
    }, [shouldPlay, anime, episodes, isLoadingEpisodes, languagesAreSet]);

    const handleOpenFolder = async () => {
        if (!anime || !anime.folder) return;
        const result = await window.electron.openFolder("anime", anime.folder, (anime.root || undefined));
        if (!result.success) showToast({
            title: "Error opening folder",
            message: result.message,
            type: "error",
        });
    };

    const addAnimeFolder = useAddAnimeFolder();

    const handleAddAnimeFolder = async () => {
        if (!anime) return;
        const folder = await window.electron.selectDirectory("anime");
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
    };

    const reviewButtonRef = useRef<HTMLButtonElement>(null);

    const [openLocalReview, setOpenLocalReview] = useState(false);
    const [reviewAnilistId, setReviewAnilistId] = useState<number | null>(null);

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
            const result = await deleteReview.mutateAsync({ type: "anime", review });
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

    const [openEpisodeSourceSelection, setOpenEpisodeSourceSelection] = useState(false);
    const [openExtraSelection, setOpenExtraSelection] = useState(false);

    const [episodeForThumbnailSelection, setEpisodeForThumbnailSelection] = useState<Episode | null>(null);

    const updateFiles = useUpdateAnimeFiles();

    const handleUpdateFiles = async () => {
        if (!anime || !anime.folder) return;
        try {
            const result = await updateFiles.mutateAsync({ animeId: anime.id });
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

    const animeMetadata = { filesize, extension, resolution, videoCodec, audioCodecs, audioLanguage, subtitleLanguage };

    const subtitleInputRef = useRef<HTMLInputElement>(null);

    const addSubtitleFile = useAddSubtitleFile();

    const handleAddSubtitleFile = async (file: File) => {
        if (!anime) return;
        try {
            const result = await addSubtitleFile.mutateAsync({ mediaId: anime.id, type: "anime", subtitleFile: file });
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

    const handleOpenRecommendation = async (anilistId: number, libraryId: number | null) => {
        if (libraryId) {
            navigate(`/anime/${libraryId}`);
        } else {
            const result = await window.electron.openExternalLink(`https://anilist.co/anime/${anilistId}`);
            if (!result.success) showToast({ title: "Could not open anime", message: result.message, type: "error" });
        }
    };

    const scrollRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        scrollRef.current?.scrollTo({ top: 0, behavior: "auto" });
        window.scrollTo({ top: 0, behavior: "auto" });
    }, [animeId, isLoading]);

    const { handleScrollToTop } = useScrollToTop(scrollRef);

    if (isLoading) {
        return (
            <div className="flex h-full w-full flex-col items-center justify-center gap-3 text-white/55">
                <LoaderCircle size={26} className="animate-spin text-cyan-100/70" />
                <span className="text-xs tracking-wide">Loading…</span>
            </div>
        )
    }

    if (error || !anime) {
        return (
            <div className="mx-auto flex h-full w-full max-w-375 flex-col items-center justify-center gap-4 p-6 text-center">
                <div className="flex size-14 items-center justify-center rounded-2xl border border-white/10 bg-white/5 text-white/45">
                    <Sparkles size={24} />
                </div>
                <div>
                    <h1 className="text-lg font-medium text-white/85">
                        Anime not found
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
                <ContextMenuTrigger className="relative isolate min-h-122.5 overflow-hidden rounded-3xl border border-white/10 bg-zinc-950 shadow-2xl md:min-h-135">
                    {anime.backdrop
                        ? <img src={anime.backdrop} className="absolute inset-0 -z-20 h-full w-full object-cover opacity-60" />
                        : <div className="absolute inset-0 -z-20 flex items-center justify-center bg-zinc-950/80" />
                    }
                    <div className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,rgba(9,9,11,0.97)_0%,rgba(9,9,11,0.8)_55%,rgba(9,9,11,0.4)_100%),linear-gradient(0deg,rgba(9,9,11,0.97)_0%,transparent_70%)]" />
                    <div className="relative flex min-h-122.5 flex-col justify-between md:min-h-135">
                        <nav className="flex items-center justify-between p-5 md:px-8 md:pt-7">
                            <Link to="/anime" className="inline-flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-white/60 transition hover:bg-white/8 hover:text-white">
                                <ArrowLeft size={16} /> Library
                            </Link>
                            <span className="flex items-center gap-2 text-[10px] font-medium uppercase tracking-[.2em] text-white/40">
                                <Sparkles size={14} /> FRAME / ANIME
                            </span>
                        </nav>
                        <div className="grid items-start grid-cols-12 gap-8 px-5 pb-8 pt-10 md:gap-10 md:px-10 md:pb-12">
                            <ContextMenu open={openPosterMenu} onOpenChange={setOpenPosterMenu}>
                                <ContextMenuTrigger className="col-span-3 overflow-hidden rounded-2xl border border-white/15 bg-white/5 shadow-2xl shadow-black/50 w-full">
                                    <div >
                                        <div className="aspect-2/3">
                                            {anime.poster
                                                ? <img src={anime.poster} className="h-full w-full object-cover" />
                                                : <PosterFallback iconSize={42} type="anime" />
                                            }
                                        </div>
                                    </div>
                                </ContextMenuTrigger>
                                <ContextMenuContent className="min-w-48 rounded-xl border-white/10 bg-black/70 p-1 text-white shadow-2xl backdrop-blur-xl">
                                    <ContextMenuItem
                                        onClick={() => setOpenPosterSelection(true)}
                                        className="rounded-lg px-2 py-1 text-sm font-light data-highlighted:bg-white/10 data-highlighted:text-white"
                                    >
                                        <Image size={14} /> Change anime poster
                                    </ContextMenuItem>
                                </ContextMenuContent>
                            </ContextMenu>
                            <div className="min-w-0 col-span-9">
                                <div className="mb-3 flex flex-wrap gap-2">
                                    {genres.map((genre, index) => (
                                        <span key={index} className="rounded-full border border-white/12 bg-white/5 px-3 py-1 text-[11px] text-white/55">
                                            {genre}
                                        </span>
                                    ))}
                                </div>
                                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-2">
                                    <h1 className="max-w-4xl text-4xl font-light leading-tight tracking-tight text-white md:text-6xl">
                                        {anime.title || anime.folder || "Untitled"}
                                    </h1>
                                    {anime.originalTitle && anime.originalTitle.toLowerCase() !== (anime.title || anime.folder || "").toLowerCase() && (
                                        <span className="text-sm leading-normal text-white/40 md:text-base">
                                            ({anime.originalTitle})
                                        </span>
                                    )}
                                </div>
                                <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-white/50">
                                    <span className="flex items-center gap-1.5">
                                        <CalendarDays className="mr-1.5 inline" size={14} /> {season}
                                    </span>
                                    <span className="flex items-center gap-1.5">
                                        <MonitorPlay className="mr-1.5 inline" size={14} /> {isMovie ? "Movie" : (anime.episodes ? `${anime.episodes} ${anime.episodes > 1 ? "episodes" : "episode"}` : "Unknown")}
                                    </span>
                                    <span className="flex items-center gap-1.5">
                                        <Clock3 className="mr-1.5 inline" size={14} /> {isMovie ? `${anime.duration ?? 0} min` : `${anime.duration ?? 0} min / episode`}
                                    </span>
                                    <span className="flex items-center gap-1.5">
                                        <Video className="mr-1.5 inline" size={14} /> {studios.join(", ") || "Unknown"}
                                    </span>
                                </div>
                                <div className="review-content mt-6 max-w-3xl text-sm leading-7 text-white/65 md:text-base">
                                    <div dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(anime.description || "No description available for this title.") }} />
                                </div>

                                <div className="mt-7 flex flex-wrap gap-3">
                                    <Button
                                        className={`h-11 gap-2 rounded-xl px-5 text-zinc-950 cursor-pointer bg-cyan-100 hover:bg-cyan-50 hover:text-zinc-950`}
                                        disabled={!anime.folder || !!playingEpisode}
                                        onClick={handleWatchAnime}
                                    >
                                        <Play size={16} fill="currentColor" /> {!anime.folder
                                            ? "No folder"
                                            : playingEpisode
                                                ? "Watching..."
                                                : anime.episodesWatched === 0
                                                    ? "Start watching"
                                                    : anime.status === "dropped"
                                                        ? "Retake series"
                                                        : anime.status === "completed"
                                                            ? "Start rewatch"
                                                            : "Continue watching"
                                        }
                                    </Button>
                                    {anime.folder ? (
                                        <Button
                                            variant="ghost"
                                            onClick={handleOpenFolder}
                                            className="h-11 cursor-pointer gap-2 rounded-xl border border-white/15 bg-white/5 px-4 text-white/75 hover:bg-white/10 hover:text-white"
                                        >
                                            <FolderOpen size={16} />Open folder
                                        </Button>
                                    ) : (
                                        <Button
                                            variant="ghost"
                                            onClick={handleAddAnimeFolder}
                                            className="h-11 cursor-pointer gap-2 rounded-xl border border-white/15 bg-white/5 px-4 text-white/75 hover:bg-white/10 hover:text-white"
                                        >
                                            <FolderOpen size={16} />Select folder
                                        </Button>
                                    )}
                                    <div className="flex h-11 items-center overflow-hidden rounded-xl border border-emerald-200/15 bg-emerald-300/5">
                                        {anime.rating ? (
                                            <div className="flex h-full items-center gap-2 border-r border-emerald-200/10 px-3">
                                                <Star size={14} fill="currentColor" className="text-amber-100/80" />
                                                <span className="text-sm font-medium tabular-nums text-white/80">{calculateRating(anime.rating, config?.animePreferences.ratingSystem || "over5")}</span>
                                                <span className="text-[9px] uppercase tracking-[0.12em] text-white/35">Your rating</span>
                                            </div>
                                        ) : (
                                            <div className="flex h-full items-center gap-2 border-r border-emerald-200/10 px-3">
                                                <Star size={14} className="text-white/35" />
                                                <span className="text-xs font-medium text-white/45">Not rated</span>
                                            </div>
                                        )}
                                        {config?.animePreferences.reviewWith === "local" || !anime.anilistId ? (
                                            <Button
                                                ref={reviewButtonRef}
                                                variant="ghost"
                                                onClick={() => setOpenLocalReview(true)}
                                                className="h-full cursor-pointer justify-between gap-2 rounded-none px-3 text-xs text-emerald-100/75 hover:bg-emerald-300/10 hover:text-emerald-50"
                                            >
                                                Add review <FilePlus2 size={13} />
                                            </Button>
                                        ) : (
                                            <Button
                                                ref={reviewButtonRef}
                                                variant="ghost"
                                                onClick={() => {
                                                    setOpenLocalReview(true)
                                                    setReviewAnilistId(anime.anilistId || null)
                                                }}
                                                className="h-full cursor-pointer justify-between gap-2 rounded-none px-3 text-xs text-emerald-100/75 hover:bg-emerald-300/10 hover:text-emerald-50"
                                            >
                                                Review on Anilist <ExternalLink size={13} />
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
                        onClick={() => setOpenBackgroundSelection(true)}
                        className="rounded-lg px-2 py-1 text-sm font-light data-highlighted:bg-white/10 data-highlighted:text-white"
                    >
                        <Image size={14} /> Change background image
                    </ContextMenuItem>
                </ContextMenuContent>
            </ContextMenu>
            <div className="grid items-stretch gap-6 py-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:auto-rows-min">
                <section className={`rounded-2xl border border-white/8 bg-linear-to-br from-white/4.5 to-black/20 p-5 shadow-xl md:p-6 lg:col-start-1 lg:row-start-1 ${isMovie ? "flex h-full flex-col" : ""}`}>
                    <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-white/8 pb-4">
                        <div>
                            <h2 className="flex items-center gap-2 text-sm font-medium uppercase tracking-[.15em] text-white/70">
                                {isMovie
                                    ? <Video size={15} className="text-cyan-100/70" />
                                    : <ListVideo size={15} className="text-cyan-100/70" />
                                }
                                {isMovie
                                    ? "Feature film"
                                    : "Episodes list"
                                }
                            </h2>
                            <p className="mt-1 text-[11px] text-white/35">
                                {isMovie
                                    ? "Movie and extras"
                                    : `${anime.episodes} episodes`
                                }
                            </p>
                        </div>
                        {!isMovie && !isLoadingEpisodes && !hasEpisodeListMismatch && (
                            <div className="flex shrink-0 items-center gap-2">
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => setOpenExtraSelection(true)}
                                    className="h-8 gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2.5 text-[11px] text-white/65 hover:bg-white/10 hover:text-white"
                                >
                                    <Plus size={13} /> Add extras
                                </Button>
                                <Button

                                    variant="ghost"
                                    size="sm"
                                    onClick={() => setOpenEpisodeSourceSelection(true)}
                                    className="h-8 gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2.5 text-[11px] text-white/65 hover:bg-white/10 hover:text-white"
                                >
                                    <Link2 size={13} /> Change source
                                </Button>
                            </div>
                        )}
                    </div>
                    {isLoadingEpisodes ? (
                        <div className="flex h-170 flex-col items-center justify-center gap-3 rounded-2xl border border-white/8 bg-white/2.5 text-center">
                            <LoaderCircle size={20} className="animate-spin text-cyan-100/65" />
                            <p className="text-xs text-white/45">Loading episodes...</p>
                        </div>
                    ) : hasEpisodeListMismatch ? (
                        <div className="flex h-170 flex-col items-center justify-center rounded-2xl border border-white/8 bg-white/2.5 px-6 text-center">
                            <div className="mb-4 flex size-12 items-center justify-center rounded-xl border border-cyan-100/10 bg-cyan-100/5 text-cyan-100/60">
                                <ListVideo size={20} />
                            </div>
                            <h3 className="text-sm font-medium text-white/80">
                                {episodes && episodes.length === 0 ? "No episodes registered" : "Episode list needs review"}
                            </h3>
                            <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-white/40">
                                {episodes && episodes.length === 0
                                    ? anime.episodes
                                        ? `No episodes are registered for this entry. The anime data indicates ${anime.episodes} episodes.`
                                        : "No episodes are registered for this entry yet. Choose a source to build its episode list."
                                    : `The anime data indicates ${anime.episodes} episodes, but ${episodes?.length} are currently listed.`}
                            </p>
                            <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => setOpenEpisodeSourceSelection(true)}
                                className="mt-4 gap-2 rounded-lg border border-white/10 bg-white/5 text-xs text-white/70 hover:bg-white/10 hover:text-white"
                            >
                                Review episode sources
                            </Button>
                        </div>
                    ) : isMovie && movieEpisode ? (
                        <div className="flex flex-1 flex-col">
                            <ContextMenu>
                                <ContextMenuTrigger className="relative block min-h-80 flex-1 overflow-hidden rounded-xl border border-white/10 bg-black/30 text-left">
                                    {movieEpisode.thumbnail || anime.backdrop ? (
                                        <img src={movieEpisode.thumbnail || anime.backdrop || undefined} className="absolute inset-0 size-full object-cover" />
                                    ) : (
                                        <div className="absolute inset-0 bg-gray-800" />
                                    )}
                                    <div className="absolute inset-0 bg-linear-to-t from-black/90 via-black/20 to-black/25" />
                                    <span className="absolute left-4 top-4 rounded-md border border-white/15 bg-black/45 px-2 py-1 text-[10px] font-medium uppercase tracking-[.15em] text-white/75 backdrop-blur-sm">
                                        Feature film
                                    </span>
                                    <Button
                                        variant="ghost" size="icon"
                                        disabled={!movieEpisode.filename || !!playingEpisode}
                                        onClick={() => handlePlayEpisode(movieEpisode, false)}
                                        className="absolute left-1/2 top-1/2 size-14 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/25 bg-black/45 text-white shadow-xl backdrop-blur-md hover:bg-white/20 hover:text-white"
                                    >
                                        <Play size={22} fill="currentColor" />
                                    </Button>
                                    <div className="absolute inset-x-0 bottom-0 bg-linear-to-t from-black/95 via-black/70 to-transparent p-4 pt-10 md:p-5 md:pt-12">
                                        <div>
                                            <div className="flex flex-wrap items-center justify-between gap-2 text-[10px]">
                                                <div className="min-w-0 flex-1">
                                                    <h3 className="truncate text-sm font-medium text-white/90 md:text-base">{movieEpisode.title || anime.title}</h3>
                                                    <p className="mt-0.5 truncate text-[10px] text-white/50">{movieEpisode.filename || "Main feature"}</p>
                                                </div>
                                                <span className="shrink-0 rounded-md border border-white/15 bg-black/45 px-2 py-1 text-[10px] tabular-nums text-white/75 backdrop-blur-sm">
                                                    <Clock3 size={11} className="mr-1 inline text-cyan-100/70" />{formatMinutes(movieEpisode.duration ?? anime.duration ?? 0)}
                                                </span>
                                            </div>
                                            <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-white/15">
                                                <div className="h-full rounded-full bg-cyan-100/75 transition-[width] duration-500" style={{ width: `${movieProgress}%` }} />
                                            </div>
                                            <div className="mt-1.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-[9px] text-white/50">
                                                <span>Resume at <span className="ml-0.5 tabular-nums text-white/75">{formatSeconds(movieEpisode.lastPlaytime || 0)}</span></span>
                                                <span>Last watched · {movieEpisode.lastWatched ? formatDateShort(movieEpisode.lastWatched) : "Never"}</span>
                                            </div>
                                        </div>
                                    </div>
                                </ContextMenuTrigger>
                                <ContextMenuContent className="min-w-48 rounded-xl border-white/10 bg-black/70 p-1 text-white shadow-2xl backdrop-blur-xl">
                                    <ContextMenuItem
                                        onClick={() => setEpisodeForThumbnailSelection(movieEpisode)}
                                        className="rounded-lg px-2 py-1 text-sm font-light data-highlighted:bg-white/10 data-highlighted:text-white"
                                    >
                                        <Image size={14} /> Change thumbnail image
                                    </ContextMenuItem>
                                </ContextMenuContent>
                            </ContextMenu>
                            <section className="mt-4 border-t border-white/8 pt-4">
                                <div className="mb-3 flex items-center justify-between gap-3">
                                    <h3 className="flex items-center gap-2 text-xs font-medium uppercase tracking-[.14em] text-white/60">
                                        <MonitorPlay size={14} className="text-cyan-100/65" /> Extras
                                    </h3>
                                    <div className="flex items-center gap-2">
                                        <Button
                                            variant="ghost" size="sm"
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
                                                {group.episodes.sort((a, b) => (a.number || 0) - (b.number || 0)).map((episode) => {
                                                    const number = episode.number ?? 0;
                                                    const watched = group.episodesWatched;
                                                    return (
                                                        <EpisodeCard
                                                            key={episode.id}
                                                            episode={episode}
                                                            type="anime"
                                                            media={anime}
                                                            metadata={animeMetadata}
                                                            watched={number <= watched}
                                                            onThumbnailSelect={() => setEpisodeForThumbnailSelection(episode)}
                                                            playButton={
                                                                <Button
                                                                    variant="ghost" size="icon"
                                                                    title="Play episode"
                                                                    onClick={() => handlePlayEpisode(episode, false)}
                                                                    disabled={!!playingEpisode || isMarkingEpisodeAsWatched || isResettingAnimeProgress}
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
                    ) : (
                        <div className="soft-scrollbar max-h-170 space-y-2 overflow-y-auto pr-1">
                            {episodes && mainEpisodes.sort((a, b) => (a.number || 0) - (b.number || 0)).map((episode) => {
                                const number = episode.number ?? 0;
                                const watched = anime.episodesWatched;
                                return (
                                    <EpisodeCard
                                        key={episode.id}
                                        episode={episode}
                                        type="anime"
                                        media={anime}
                                        metadata={animeMetadata}
                                        watched={number <= watched}
                                        onThumbnailSelect={() => setEpisodeForThumbnailSelection(episode)}
                                        playButton={
                                            <Button
                                                variant="ghost" size="icon"
                                                title="Play episode"
                                                onClick={() => handlePlayEpisode(episode, false)}
                                                disabled={!!playingEpisode || isMarkingEpisodeAsWatched || isResettingAnimeProgress}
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
                            {episodeGroups.map((group) => (
                                <div key={group.id}>
                                    <div className="flex items-center gap-3 py-2">
                                        <div className="h-px flex-1 bg-violet-200/15" />
                                        <span className="shrink-0 text-[10px] font-medium uppercase tracking-[.14em] text-violet-100/65">
                                            {group.title}
                                        </span>
                                        <div className="h-px flex-1 bg-violet-200/15" />
                                    </div>
                                    <div className="space-y-2">
                                        {group.episodes.sort((a, b) => (a.number || 0) - (b.number || 0)).map((episode) => {
                                            const number = episode.number ?? 0;
                                            const watched = group.episodesWatched;
                                            return (
                                                <EpisodeCard
                                                    key={episode.id}
                                                    episode={episode}
                                                    type="anime"
                                                    media={anime}
                                                    metadata={animeMetadata}
                                                    watched={number <= watched}
                                                    onThumbnailSelect={() => setEpisodeForThumbnailSelection(episode)}
                                                    playButton={
                                                        <Button
                                                            variant="ghost" size="icon"
                                                            title="Play episode"
                                                            onClick={() => handlePlayEpisode(episode, false)}
                                                            disabled={!!playingEpisode || isMarkingEpisodeAsWatched || isResettingAnimeProgress}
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
                            {anime.folder && (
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
                        {[
                            [HardDrive, "Filesize", !filesize ? "No data" : isMovie ? `${prettyBytes(filesize)}${extension ? ` (${extension})` : ""}` : `${prettyBytes(filesize)} (${availableCount} of ${episodes?.length} eps)`],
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
                                            : "no subtitles"}
                                    </div>
                                </div>
                                <Select
                                    value={subtitleLanguage}
                                    onValueChange={(value) => setSubtitleLanguage(value ?? "")}
                                    disabled={!anime.folder || subtitleLanguagesItems.length <= 1}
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
                                    variant="ghost" size="sm"
                                    className="cursor-pointer h-8 w-full justify-center gap-1.5 rounded-lg border border-white/8 px-2 text-[11px] text-white/50"
                                    onClick={() => subtitleInputRef.current?.click()}
                                    disabled={!anime.folder}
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

                <section className="mb-8 rounded-2xl border border-white/8 bg-black/20 p-5 md:p-7 lg:col-span-2">
                    <div className="mb-5 flex items-center justify-between gap-3">
                        <div>
                            <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-[0.18em] text-cyan-100/50">
                                <Users size={14} /> Characters
                            </div>
                            <h2 className="mt-1 text-lg font-light text-white/85">On screen</h2>
                        </div>
                        <span className="rounded-full border border-white/8 bg-white/4 px-2.5 py-1 text-[10px] text-white/45">
                            {animeDetails.characters?.length || 0} characters
                        </span>
                    </div>
                    <div className="soft-scrollbar max-h-112.5 overflow-y-auto pr-1">
                        <div className="grid gap-2 sm:grid-cols-2">
                            {animeDetails.characters && animeDetails.characters.map((character: AnilistCharacter, index) => {
                                const voiceActor = character.voiceActors[0];
                                const hasCharacterImage = character.node.image.medium && !character.node.image.medium.includes("/default.jpg");
                                const hasVoiceActorImage = voiceActor?.image.medium && !voiceActor.image.medium.includes("/default.jpg");
                                return (
                                    <article key={`${character.node.id}-${character.role}-${index}`} className="flex min-w-0 items-center gap-3 rounded-xl border border-white/8 bg-linear-to-r from-cyan-100/[0.035] to-transparent p-2.5 transition-colors hover:border-cyan-100/15 hover:bg-white/5">
                                        <div className="flex shrink-0 gap-1.5">
                                            <div className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-white/10 bg-zinc-900">
                                                {hasCharacterImage
                                                    ? <img src={character.node.image.medium} loading="lazy" className="size-full object-cover object-center" />
                                                    : <Users size={17} className="text-white/25" />
                                                }
                                            </div>
                                            <div className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-white/10 bg-zinc-900">
                                                {hasVoiceActorImage
                                                    ? <img src={voiceActor.image.medium} loading="lazy" className="size-full object-cover object-center" />
                                                    : <Mic2 size={17} className="text-white/25" />
                                                }
                                            </div>
                                        </div>
                                        <div className="min-w-0 flex-1">
                                            <h3 className="truncate text-xs font-medium text-white/80" title={character.node.name.full}>
                                                {character.node.name.full || "Unknown character"}
                                            </h3>
                                            <p className="mt-1 truncate text-[11px] text-white/40" title={voiceActor?.name.full}>
                                                {voiceActor?.name.full || "Voice actor unavailable"}
                                            </p>
                                        </div>
                                        <span className="shrink-0 rounded-md border border-cyan-100/10 bg-cyan-100/5 px-2 py-1 text-[9px] uppercase tracking-wider text-cyan-100/50">
                                            {character.role}
                                        </span>
                                    </article>
                                );
                            })}
                            {(!animeDetails.characters || animeDetails.characters.length === 0) && (
                                <div className="col-span-full rounded-xl border border-dashed border-white/10 p-8 text-center text-xs text-white/35">
                                    Character information is unavailable.
                                </div>
                            )}
                        </div>
                    </div>
                </section>
                <section className="mb-8 rounded-2xl border border-white/8 bg-black/20 p-5 md:p-7 lg:col-span-2">
                    <div className="mb-5 flex items-center justify-between gap-3">
                        <div>
                            <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-[0.18em] text-violet-100/50">
                                <BriefcaseBusiness size={14} /> Crew
                            </div>
                            <h2 className="mt-1 text-lg font-light text-white/85">Behind the scenes</h2>
                        </div>
                        <span className="rounded-full border border-white/8 bg-white/4 px-2.5 py-1 text-[10px] text-white/45">
                            {animeDetails.crew?.length || 0} crew members
                        </span>
                    </div>
                    <div className="soft-scrollbar max-h-112.5 overflow-y-auto pr-1">
                        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                            {animeDetails.crew && animeDetails.crew.map((crew: AnilistCrew, index) => {
                                const crewImage = crew.node.image.medium;
                                const hasImage = crewImage && !crewImage.includes("/default.jpg");
                                return (
                                    <article key={`${crew.node.id}-${crew.role}-${index}`} className="flex min-w-0 items-center gap-3 rounded-xl border border-white/8 bg-linear-to-r from-white/[0.035] to-transparent p-3 transition-colors hover:border-violet-100/15 hover:bg-white/5">
                                        <div className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-white/10 bg-zinc-900">
                                            {hasImage
                                                ? <img src={crewImage} loading="lazy" className="size-full object-cover object-center" />
                                                : <Film size={17} className="text-white/25" />
                                            }
                                        </div>
                                        <div className="min-w-0 flex-1">
                                            <h3 className="truncate text-xs font-medium text-white/80" title={crew.node.name.full}>
                                                {crew.node.name.full || "Unknown crew member"}
                                            </h3>
                                            <p className="mt-1 truncate text-[11px] text-white/40" title={crew.role}>
                                                {crew.role}
                                            </p>
                                        </div>
                                        <span className="shrink-0 rounded-md border border-violet-100/10 bg-violet-100/5 px-2 py-1 text-[9px] uppercase tracking-wider text-violet-100/50">
                                            Crew
                                        </span>
                                    </article>
                                );
                            })}
                            {(!animeDetails.crew || animeDetails.crew.length === 0) && (
                                <div className="col-span-full rounded-xl border border-dashed border-white/10 p-8 text-center text-xs text-white/35">
                                    Crew information is unavailable.
                                </div>
                            )}
                        </div>
                    </div>
                </section>
                <section className="mb-6 rounded-2xl border border-white/8 bg-black/20 p-5 md:p-7 lg:col-span-2">
                    <div className="mb-5 flex items-center justify-between gap-3">
                        <div>
                            <div className="text-xs font-medium uppercase tracking-[0.18em] text-white/40">Reviews</div>
                            <h2 className="mt-1 text-lg font-light text-white/85">Your take & community</h2>
                        </div>
                        {animeDetails.reviews && <span className="text-xs text-white/30">{animeDetails.reviews.length} community reviews</span>}
                    </div>
                    {!!animeDetails?.myReviews?.length &&
                        <div className="mb-4 space-y-3">
                            {animeDetails.myReviews.map((review) => (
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
                                                    ★ {calculateRating(review.rating, config?.animePreferences.ratingSystem || "over5")}
                                                </span>
                                            )}
                                            {!review.anilistId && (
                                                <>
                                                    <Button
                                                        variant="ghost" size="icon-lg"
                                                        title="Edit review"
                                                        onClick={() => handleEditReview(review)}
                                                        className="size-9 rounded-lg text-white/35 hover:bg-cyan-400/10 hover:text-cyan-200"
                                                    >
                                                        <Pencil size={16} />
                                                    </Button>
                                                    <Button
                                                        variant="ghost" size="icon-lg"
                                                        title="Delete review"
                                                        onClick={() => handleDeleteReview(review)}
                                                        className="size-9 rounded-lg text-white/35 hover:bg-rose-400/10 hover:text-rose-200"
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
                            {animeDetails.reviews && animeDetails.reviews.map((review: AnilistReview, index) => (
                                <article key={`${review.id}-${index}`} className="rounded-xl border border-white/7 bg-white/2.5 p-4 transition-colors hover:border-white/12 hover:bg-white/4 md:p-5">
                                    <div className="flex items-center justify-between gap-3">
                                        <div className="flex min-w-0 items-center gap-3">
                                            <div className="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full border border-white/8 bg-white/5 text-xs text-white/55">
                                                {review.user?.avatar.medium
                                                    ? <img src={review.user.avatar.medium} loading="lazy" className="size-full object-cover" />
                                                    : review.user?.name.slice(0, 1) || "?"}
                                            </div>
                                            <div className="min-w-0">
                                                <p className="truncate text-sm text-white/75">{review.user?.name || "AniList user"}</p>
                                                <p className="text-[10px] text-white/35">Community review</p>
                                            </div>
                                        </div>
                                        {review.score != null && (
                                            <span className="shrink-0 rounded-md border border-amber-200/10 bg-amber-200/5 px-2 py-1 text-[10px] text-amber-100/65">
                                                ★ {review.score}/100
                                            </span>
                                        )}
                                    </div>
                                    <div className="soft-scrollbar mt-4 max-h-56 overflow-y-auto pr-1 text-sm leading-6 text-white/55">
                                        {review.summary || "No review summary provided."}
                                    </div>
                                </article>
                            ))}
                            {(!animeDetails.reviews || animeDetails.reviews.length === 0) && (
                                <div className="col-span-full rounded-xl border border-dashed border-white/10 p-8 text-center text-xs text-white/35">
                                    No community reviews available yet.
                                </div>
                            )}
                        </div>
                    </div>
                </section>
                <section className="mb-8 rounded-2xl border border-white/8 bg-black/20 p-5 md:p-7 lg:col-span-2">
                    <div className="mb-5 flex items-end justify-between gap-3">
                        <div>
                            <div className="text-xs font-medium uppercase tracking-[0.18em] text-white/40">Discover</div>
                            <h2 className="mt-1 text-lg font-light text-white/85">Similar anime</h2>
                        </div>
                        <span className="text-xs text-white/30">{animeDetails.recommendations?.length || 0} recommendations</span>
                    </div>
                    {animeDetails.recommendations && animeDetails.recommendations.length ? (
                        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
                            {animeDetails.recommendations.map((recommendation: AnilistRecommendation, i) => {
                                const recommendedAnime = recommendation.mediaRecommendation;
                                const title = recommendedAnime?.title?.romaji || recommendedAnime?.title?.english || "Untitled anime";
                                return (
                                    <div
                                        key={recommendedAnime.id}
                                        onClick={() => handleOpenRecommendation(recommendedAnime.id, recommendedAnime.library_id)}
                                        className="min-w-0 flex-col justify-start whitespace-normal rounded-xl group"
                                    >
                                        <div className="cursor-pointer  aspect-2/3 overflow-hidden w-full rounded-xl border border-white/8 bg-white/5 transition duration-300 group-hover:-translate-y-1 group-hover:border-white/25 group-hover:shadow-cyan-950/30">
                                            {recommendedAnime.coverImage.extraLarge
                                                ? (
                                                    <img
                                                        src={recommendedAnime.coverImage.extraLarge}
                                                        loading="lazy"
                                                        className="h-full w-full object-cover"
                                                    />
                                                ) : (
                                                    <PosterFallback iconSize={34} type="anime" />
                                                )
                                            }
                                        </div>
                                        <span className="mt-2.5 block w-full truncate px-1 text-sm font-medium text-white/75 transition hover:text-cyan-100 cursor-pointer" title={title}>
                                            {title}
                                        </span>
                                        <span className="mt-1 flex w-full items-center justify-between px-1 pb-2 text-[11px] text-white/35">
                                            <span>
                                                {recommendedAnime.seasonYear ? recommendedAnime.seasonYear : "Release date unknown"}
                                            </span>

                                            <span className="inline-flex items-center gap-1 text-cyan-100/80 cursor-pointer hover:text-cyan-100">
                                                {recommendedAnime.library_id ? (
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
                                );
                            })}
                        </div>
                    ) : (
                        <div className="flex h-36 items-center justify-center rounded-xl border border-dashed border-white/10 bg-white/2 text-xs text-white/35">
                            No recommendations available.
                        </div>
                    )}
                </section>
            </div >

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
                        description="This review will be permanently removed from this anime."
                        actionLabel="Delete"
                        destructive
                        onAction={deleteAlertProps.onAction}
                    />
                )
            }
            {
                continuePlayingAlertProps.open && (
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
                )
            }
            {
                trackingAlertProps.open && (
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
                )
            }
            {
                resetAlertProps.open && (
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
                )
            }
            {
                markWatchedAlertProps.open && (
                    <ConfirmationAlert
                        open={markWatchedAlertProps.open}
                        onOpenChange={(open) => { if (!open) markWatchedAlertProps.onOpenChange(false); }}
                        title="Marking episode as watched"
                        description="You didn't finish the previous episodes. This will mark all previous episodes as watched."
                        actionLabel="Mark as watched"
                        onAction={() => {
                            trackingAlertProps.onAction()
                        }}
                    />
                )
            }
            {
                resetProgressAlertProps.open && (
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
                )
            }
            {
                confirmMarkEpisodeAlertProps.open && (
                    <ConfirmationAlert
                        open={confirmMarkEpisodeAlertProps.open}
                        onOpenChange={(open) => { if (!open) confirmMarkEpisodeAlertProps.onOpenChange(false); }}
                        title="Episode finished"
                        description={watchWithoutTracking
                            ? "Mark this episode as watched?"
                            : username
                                ? "Mark this episode as watched and update your AniList progress?"
                                : "Mark this episode as watched and update your progress?"
                        }
                        actionLabel="Confirm"
                        onAction={confirmMarkEpisodeAlertProps.onAction}
                    />
                )
            }
            {
                openPosterSelection && (
                    <AnimePosterSelectionModal
                        open={openPosterSelection}
                        onOpenChange={setOpenPosterSelection}
                        anime={anime}
                        onClose={() => setOpenPosterSelection(false)}
                    />
                )
            }
            {
                openEpisodeSourceSelection && (
                    <AnimeEpisodeSourceSelectionModal
                        open={openEpisodeSourceSelection}
                        onOpenChange={setOpenEpisodeSourceSelection}
                        anime={anime}
                    />
                )
            }
            {
                openExtraSelection && (
                    <AnimeExtrasSelectionModal
                        open={openExtraSelection}
                        onOpenChange={setOpenExtraSelection}
                        anime={anime}
                    />
                )
            }
            {
                openBackgroundSelection && (
                    <AnimeBackgroundSelectionModal
                        open={openBackgroundSelection}
                        onOpenChange={setOpenBackgroundSelection}
                        anime={anime}
                        onClose={() => setOpenBackgroundSelection(false)}
                    />
                )
            }
            {
                openSourcesList && (
                    <SourcesListModal
                        open={openSourcesList}
                        onOpenChange={setOpenSourcesList}
                        type="anime"
                        media={anime}
                    />
                )
            }
            {
                episodeForThumbnailSelection && (
                    <ThumbnailSelectionModal
                        open={!!episodeForThumbnailSelection}
                        onOpenChange={(open) => { if (!open) setEpisodeForThumbnailSelection(null); }}
                        type="anime"
                        media={anime}
                        episode={episodeForThumbnailSelection}
                        onClose={() => setEpisodeForThumbnailSelection(null)}
                    />
                )
            }
            {
                openLocalReview && (
                    <LocalReviewModal
                        open={openLocalReview}
                        onOpenChange={setOpenLocalReview}
                        media={anime}
                        reviewForId={reviewAnilistId || undefined}
                        type="anime"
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
}

export default AnimeDetailsPage;

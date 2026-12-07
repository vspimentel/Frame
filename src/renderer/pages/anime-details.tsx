import { Link, useParams, useSearchParams } from "react-router";
import { ArrowLeft, CalendarDays, Clock3, Clapperboard, Play, Star, Users, ListVideo, FolderOpen, FilePlus2, Sparkles, MessageSquare, BriefcaseBusiness, HardDrive, MonitorPlay, Languages, Video, Link2, LoaderCircle, ExternalLink, ArrowUp, Headphones, Search, RefreshCcw, ImagePlus, AlertTriangle, Pause } from "lucide-react";
import { Button } from "#components/ui/button";
import AnimeArtwork from "#components/anime/anime-artwork";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "#components/ui/select";
import { useEffect, useMemo, useRef, useState } from "react";
import { useAppContext } from "#hooks/common/usePageContext";
import { useGetAnimeDetails } from "#hooks/services/anime/useGetAnimeDetails";
import { useScrollToTop } from "#hooks/common/useScrollToTop";
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuTrigger } from "#components/ui/context-menu";
import PosterFallback from "#components/fallbacks/poster-fallback";
import { formatDateShort, formatMinutes, formatSeconds, getLanguageName, getMostFrequent, safeParse, showToast } from "#utils/common";
import DOMPurify from "dompurify";
import AnimePosterSelectionModal from "#components/modals/anime/poster-selection";
import AnimeBackgroundSelectionModal from "#components/modals/anime/background-selection";
import AnimeEpisodeSourceSelectionModal from "#components/modals/anime/episode-source-selection";
import { ANIME_SEASONS_LABELS } from "#utils/constants";
import ConfirmationAlert from "#components/modals/confirmation-alert";
import { DownloadSource, PlaybackResult } from "../../main/types/common";
import type { AnimeEpisode } from "#types/anime";
import { useMarkAnimeEpisodeAsWatched } from "#hooks/actions/anime/useMarkAnimeEpisodeAsWatched";
import { useAnilistSession } from "#hooks/services/config/useAnilistSession";
import { useGetAnimeEpisodes } from "#hooks/services/anime/useGetAnimeEpisodes";
import prettyBytes from "pretty-bytes";

const characters = [{ name: "Frieren", actor: "Atsumi Tanezaki", role: "Main" }, { name: "Fern", actor: "Kana Ichinose", role: "Main" }, { name: "Stark", actor: "Chiaki Kobayashi", role: "Supporting" }];
const recommendations = ["Violet Evergarden", "The Apothecary Diaries", "To Your Eternity", "Mushishi", "Made in Abyss"];

function EpisodeStreamMetadata({
    episode,
    commonResolutionTag,
    selectedAudioLanguage,
    selectedSubtitleLanguage,
}: {
    episode: AnimeEpisode;
    commonResolutionTag: string;
    selectedAudioLanguage: string;
    selectedSubtitleLanguage: string;
}) {
    const video = safeParse<{ width: number; height: number; tag: string }>(episode.resolution, { width: 0, height: 0, tag: "Unknown" });
    const resolutionTag = video.tag || "Unknown";
    const audioLanguages = safeParse<string[]>(episode.audioLanguages, []);
    const subtitleLanguages = safeParse<string[]>(episode.subtitleLanguages, []);
    const isUncommonResolution = resolutionTag.toLowerCase() !== commonResolutionTag.toLowerCase();
    const audioUnavailable = Boolean(
        selectedAudioLanguage && selectedAudioLanguage !== "original" &&
        !audioLanguages.some((language) => language.toLowerCase() === selectedAudioLanguage.toLowerCase()),
    );
    const subtitleUnavailable = Boolean(
        selectedSubtitleLanguage && selectedSubtitleLanguage !== "none" &&
        !subtitleLanguages.some((language) => language.toLowerCase() === selectedSubtitleLanguage.toLowerCase()),
    );
    const audioPreferenceLabel = selectedAudioLanguage === "original"
        ? "Original"
        : getLanguageName(selectedAudioLanguage) || selectedAudioLanguage || "Not selected";
    const subtitlePreferenceLabel = selectedSubtitleLanguage === "none"
        ? "None"
        : getLanguageName(selectedSubtitleLanguage) || selectedSubtitleLanguage || "Not selected";

    return (
        <div className="flex min-w-0 flex-wrap gap-1.5" aria-label="Episode media metadata">
            <span
                title={`${video.width} × ${video.height}`}
                className={`inline-flex max-w-full items-center gap-1 rounded-md border px-1.5 py-1 text-[10px] ${isUncommonResolution ? "border-amber-200/25 bg-amber-200/8 text-amber-100/85" : "border-white/8 bg-white/4 text-white/50"}`}
            >
                {isUncommonResolution && <AlertTriangle size={11} className="shrink-0" />}
                <Video size={11} className="shrink-0 opacity-70" />
                <span className="truncate">{resolutionTag}</span>
            </span>
            <span
                title={audioUnavailable ? `Preferred audio (${audioPreferenceLabel}) is unavailable` : `Preferred audio: ${audioPreferenceLabel}`}
                className={`inline-flex max-w-full items-center gap-1 rounded-md border px-1.5 py-1 text-[10px] ${audioUnavailable ? "border-amber-200/25 bg-amber-200/8 text-amber-100/85" : "border-white/8 bg-white/4 text-white/50"}`}
            >
                {audioUnavailable ? <AlertTriangle size={11} className="shrink-0" /> : <Headphones size={11} className="shrink-0 opacity-70" />}
                <span className="truncate">{audioUnavailable ? `${audioPreferenceLabel} unavailable` : audioPreferenceLabel}</span>
            </span>
            <span
                title={subtitleUnavailable ? `Preferred subtitles (${subtitlePreferenceLabel}) are unavailable` : `Preferred subtitles: ${subtitlePreferenceLabel}`}
                className={`inline-flex max-w-full items-center gap-1 rounded-md border px-1.5 py-1 text-[10px] ${subtitleUnavailable ? "border-amber-200/25 bg-amber-200/8 text-amber-100/85" : "border-white/8 bg-white/4 text-white/50"}`}
            >
                {subtitleUnavailable ? <AlertTriangle size={11} className="shrink-0" /> : <Languages size={11} className="shrink-0 opacity-70" />}
                <span className="truncate">{subtitleUnavailable ? `${subtitlePreferenceLabel} unavailable` : subtitlePreferenceLabel}</span>
            </span>
        </div>
    );
}

const AnimeDetailsPage = () => {
    const { config } = useAppContext();

    const { animeId } = useParams();
    const [searchParams] = useSearchParams();

    const { data: animeDetails, isLoading, error } = useGetAnimeDetails(animeId ? parseInt(animeId) : 0);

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

    const { episodeLastPlaytime, filesize, totalFilesize, extension, resolution, videoCodec, audioCodecs, subtitleLanguagesItems, audioLanguagesItems } = useMemo(() => {
        let episodeLastPlaytime: Record<number, number> = {};

        for (const episode of episodes ?? []) {
            episodeLastPlaytime[episode.id] = episode.lastPlaytime ?? 0;
        }

        const filesize = Number(getMostFrequent(episodes?.map(ep => ep.filesize?.toString() ?? "Unknown") ?? []));
        const totalFilesize = episodes?.reduce((acc, ep) => acc + (ep.filesize ?? 0), 0) ?? 0;
        const extension = getMostFrequent(episodes?.map(ep => ep.filename?.split('.').pop() ?? "Unknown") ?? [])?.toLocaleUpperCase();

        const resolution = safeParse<{ width: number, height: number, tag: string }>(getMostFrequent(episodes?.map(ep => ep.resolution ?? "{}") ?? []) || "null", { width: 0, height: 0, tag: "unknown" });
        const videoCodec = getMostFrequent(episodes?.map(ep => ep.videoCodec ?? "Unknown") ?? []);
        const audioCodecs = safeParse<string[]>(getMostFrequent(episodes?.map(ep => ep.audioCodecs ?? "[]") ?? []) || "null", []);
        const subtitleLanguages = safeParse<string[]>(getMostFrequent(episodes?.map(ep => ep.subtitleLanguages ?? "[]") ?? []) || "null", []);
        const audioLanguages = safeParse<string[]>(getMostFrequent(episodes?.map(ep => ep.audioLanguages ?? "[]") ?? []) || "null", []);

        const audioLanguagesItems: SelectItem[] = [
            ...audioLanguages?.map((language) => ({
                value: language,
                label: language != "und" ? getLanguageName(language) || language : "Unknown",
            })) || [],
        ]

        const subtitleLanguagesItems: SelectItem[] = [
            {
                value: "none",
                label: "None",
            },
            ...subtitleLanguages?.map((language) => ({
                value: language,
                label: language != "und" ? getLanguageName(language) || language : "Unknown",
            })) || [],
        ]

        return { episodeLastPlaytime, filesize, totalFilesize, extension, resolution, videoCodec, audioCodecs, subtitleLanguagesItems, audioLanguagesItems };
    }, [episodes]);

    const listedEpisodes = episodes ?? [];
    const commonResolutionTag = resolution?.tag || "unknown";
    const movieEpisode = listedEpisodes[0];
    const hasEpisodeListMismatch = !isMovie && (
        listedEpisodes.length === 0 ||
        (anime?.episodes !== null && listedEpisodes.length !== anime?.episodes)
    );

    const [audioLanguage, setAudioLanguage] = useState<string>("");
    const [subtitleLanguage, setSubtitleLanguage] = useState<string>("none");

    useEffect(() => {
        if (!anime) return;
        setSubtitleLanguage(anime.selectedSubtitleLanguage || "none");
        setAudioLanguage(anime.selectedAudioLanguage || "");
    }, [anime]);

    const [playingEpisodeId, setPlayingEpisodeId] = useState<number | null>(null);
    const [finishedEpisodeId, setFinishedEpisodeId] = useState<number | null>(null);
    const [episodesLastPlaytime, setEpisodesLastPlaytime] = useState<Record<number, number>>(episodeLastPlaytime);

    const handlePlayEpisode = async (episodeId: number) => {
        if (!anime || playingEpisodeId !== null) return;
        setPlayingEpisodeId(episodeId);
        try {
            const result = await window.electron.playAnimeEpisode(anime.id, episodeId);
            if (!result.success) {
                setPlayingEpisodeId(null);
                showToast({
                    title: "Error playing episode",
                    message: result.message,
                    type: "error",
                });
            }
        } catch (error) {
            setPlayingEpisodeId(null);
            showToast({
                title: "Error playing episode",
                message: error instanceof Error ? error.message : "An unexpected error occurred",
                type: "error",
            });
        }
    };

    useEffect(() => {
        return window.electron.animeEpisodeClosed((payload: PlaybackResult) => {
            if (payload.finished) setFinishedEpisodeId(playingEpisodeId);
            setEpisodesLastPlaytime((prev) => ({ ...prev, [playingEpisodeId!]: payload.lastTime }));
            setPlayingEpisodeId(null);
        });
    }, [playingEpisodeId]);

    const { mutateAsync: markEpisodeAsWatched, isPending: isMarkingEpisodeAsWatched } = useMarkAnimeEpisodeAsWatched();
    const { username } = useAnilistSession();

    const handleMarkEpisodeAsWatched = async () => {
        if (!anime || !finishedEpisodeId) return;
        try {
            const result = await markEpisodeAsWatched({ animeId: anime.id, episodeId: finishedEpisodeId });
            showToast({
                title: "Episode marked as watched",
                message: result.message,
                type: result.success ? "success" : "error",
            });
        } catch (error) {
            showToast({
                title: "Could not mark episode as watched",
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
    const [openEpisodeSourceSelection, setOpenEpisodeSourceSelection] = useState(false);

    const handleOpenPosterSelection = () => {
        if (!anime || !anime.tmdbId) {
            showToast({
                title: "Error opening poster selection",
                message: "This anime does not have a TMDB ID, so poster selection is unavailable.",
                type: "error",
            });
            return;
        }
        setOpenPosterSelection(true);
    };

    const [openBackgroundSelection, setOpenBackgroundSelection] = useState(false);

    const handleOpenBackgroundSelection = () => {
        if (!anime || !anime.tmdbId) {
            showToast({
                title: "Error opening background selection",
                message: "This anime does not have a TMDB ID, so background selection is unavailable.",
                type: "error",
            });
            return;
        }
        setOpenBackgroundSelection(true);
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
                                        onClick={handleOpenPosterSelection}
                                        className="rounded-lg px-2 py-1 text-sm font-light data-highlighted:bg-white/10 data-highlighted:text-white"
                                    >
                                        Change anime poster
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
                                        <MonitorPlay className="mr-1.5 inline" size={14} /> {isMovie ? "Movie" : (anime.episodes ? `${anime.episodes} episodes` : "Unknown")}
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
                                        type="button"
                                        className={`h-11 gap-2 rounded-xl px-5 text-zinc-950 cursor-pointer bg-cyan-100 hover:bg-cyan-50 hover:text-zinc-950`}
                                    >
                                        <Play size={16} fill="currentColor" /> Start watching
                                    </Button>
                                    {anime.folder ? (
                                        <Button
                                            type="button" variant="ghost"
                                            className="h-11 cursor-pointer gap-2 rounded-xl border border-white/15 bg-white/5 px-4 text-white/75 hover:bg-white/10 hover:text-white"
                                        >
                                            <FolderOpen size={16} />Open folder
                                        </Button>
                                    ) : (
                                        <Button
                                            type="button" variant="ghost"
                                            className="h-11 cursor-pointer gap-2 rounded-xl border border-white/15 bg-white/5 px-4 text-white/75 hover:bg-white/10 hover:text-white"
                                        >
                                            <FolderOpen size={16} />Select folder
                                        </Button>
                                    )}
                                    <div className="flex h-11 items-center overflow-hidden rounded-xl border border-emerald-200/15 bg-emerald-300/5">
                                        {true ? (
                                            <div className="flex h-full items-center gap-2 border-r border-emerald-200/10 px-3">
                                                <Star size={14} fill="currentColor" className="text-amber-100/80" />
                                                <span className="text-sm font-medium tabular-nums text-white/80">5</span>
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
                                                type="button" variant="ghost"
                                                className="h-full cursor-pointer justify-between gap-2 rounded-none px-3 text-xs text-emerald-100/75 hover:bg-emerald-300/10 hover:text-emerald-50"
                                            >
                                                Add review <FilePlus2 size={13} />
                                            </Button>
                                        ) : (
                                            <Button
                                                type="button" variant="ghost"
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
                        onClick={handleOpenBackgroundSelection}
                        className="rounded-lg px-2 py-1 text-sm font-light data-highlighted:bg-white/10 data-highlighted:text-white"
                    >
                        Change background image
                    </ContextMenuItem>
                </ContextMenuContent>
            </ContextMenu>
            <div className="grid items-stretch gap-6 py-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:auto-rows-min">
                <div className="contents">
                    <section className={`rounded-2xl border border-white/8 bg-linear-to-br from-white/4.5 to-black/20 p-5 shadow-xl md:p-6 lg:col-start-1 lg:row-start-1 ${isMovie ? "flex h-full flex-col" : ""}`}>
                        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-white/8 pb-4">
                            <div>
                                <h2 className="flex items-center gap-2 text-sm font-medium uppercase tracking-[.15em] text-white/70">
                                    {isMovie ? <MonitorPlay size={15} className="text-cyan-100/70" /> : <ListVideo size={15} className="text-cyan-100/70" />}
                                    {isMovie ? "Feature film" : "Episodes list"}
                                </h2>
                                <p className="mt-1 text-[11px] text-white/35">
                                    {isMovie ? "Playback information" : `${anime.episodes} episodes`}
                                </p>
                            </div>
                            {!isMovie && (
                                <div className="flex shrink-0 items-center gap-2">
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => setOpenEpisodeSourceSelection(true)}
                                        className="h-8 gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2.5 text-[11px] text-white/65 hover:bg-white/10 hover:text-white"
                                    >
                                        <Link2 size={13} /> Change source
                                    </Button>
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        className="h-8 gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2.5 text-[11px] text-white/65 hover:bg-white/10 hover:text-white"
                                    >
                                        <FilePlus2 size={13} /> Add section
                                    </Button>
                                </div>
                            )}
                        </div>
                        {isLoadingEpisodes ? (
                            <div className="flex h-155 max-h-155 flex-col items-center justify-center gap-3 rounded-2xl border border-white/8 bg-white/2.5 text-center">
                                <LoaderCircle size={20} className="animate-spin text-cyan-100/65" />
                                <p className="text-xs text-white/45">Loading episodes...</p>
                            </div>
                        ) : hasEpisodeListMismatch ? (
                            <div className="flex h-155 max-h-155 flex-col items-center justify-center rounded-2xl border border-white/8 bg-white/2.5 px-6 text-center">
                                <div className="mb-4 flex size-12 items-center justify-center rounded-xl border border-cyan-100/10 bg-cyan-100/5 text-cyan-100/60">
                                    <ListVideo size={20} />
                                </div>
                                <h3 className="text-sm font-medium text-white/80">
                                    {listedEpisodes.length === 0 ? "No episodes registered" : "Episode list needs review"}
                                </h3>
                                <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-white/40">
                                    {listedEpisodes.length === 0
                                        ? anime.episodes
                                            ? `No episodes are registered for this entry. The anime data indicates ${anime.episodes} episodes.`
                                            : "No episodes are registered for this entry yet. Choose a source to build its episode list."
                                        : `The anime data indicates ${anime.episodes} episodes, but ${listedEpisodes.length} are currently listed.`}
                                </p>
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => setOpenEpisodeSourceSelection(true)}
                                    className="mt-4 gap-2 rounded-lg border border-white/10 bg-white/5 text-xs text-white/70 hover:bg-white/10 hover:text-white"
                                >
                                    Review episode sources
                                </Button>
                            </div>
                        ) : (
                            isMovie && listedEpisodes.length > 0 ? (
                                <div className="flex flex-1 flex-col">
                                    <ContextMenu>
                                        <ContextMenuTrigger className="relative block min-h-80 flex-1 overflow-hidden rounded-xl border border-white/10 bg-black/30 text-left">
                                            {movieEpisode?.thumbnail || anime.backdrop
                                                ? <img src={movieEpisode?.thumbnail || anime.backdrop || undefined} alt={`${anime.title} thumbnail`} className="absolute inset-0 size-full object-cover" />
                                                : <AnimeArtwork className="absolute inset-0 size-full" />
                                            }
                                            <div className="absolute inset-0 bg-linear-to-t from-black/90 via-black/20 to-black/25" />
                                            <span className="absolute left-4 top-4 rounded-md border border-white/15 bg-black/45 px-2 py-1 text-[10px] font-medium uppercase tracking-[.15em] text-white/75 backdrop-blur-sm">
                                                Feature film
                                            </span>
                                            <Button type="button" variant="ghost" size="icon" aria-label="Play movie" className="absolute left-1/2 top-1/2 size-14 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/25 bg-black/45 text-white shadow-xl backdrop-blur-md hover:bg-white/20 hover:text-white">
                                                <Play size={22} fill="currentColor" />
                                            </Button>
                                            <div className="absolute inset-x-0 bottom-0 flex flex-wrap items-end justify-between gap-4 p-5 md:p-6">
                                                <div className="min-w-0 flex-1">
                                                    <p className="mb-1 text-[10px] font-medium uppercase tracking-[.16em] text-cyan-100/70">Movie file</p>
                                                    <h3 className="truncate text-lg font-medium text-white/90 md:text-xl">{movieEpisode?.title || anime.title}</h3>
                                                    <p className="mt-1 truncate text-xs text-white/55">{movieEpisode?.filename || "Main feature"}</p>
                                                </div>
                                                <span className="shrink-0 rounded-lg border border-white/15 bg-black/45 px-3 py-2 text-xs tabular-nums text-white/75 backdrop-blur-sm">
                                                    <Clock3 size={13} className="mr-1.5 inline text-cyan-100/70" />{formatMinutes(movieEpisode?.duration ?? anime.duration ?? 0)}
                                                </span>
                                            </div>
                                        </ContextMenuTrigger>
                                        <ContextMenuContent className="min-w-48 rounded-xl border-white/10 bg-black/80 p-1 text-white shadow-2xl backdrop-blur-xl">
                                            <ContextMenuItem className="rounded-lg px-2 py-1.5 text-sm text-white/75 data-highlighted:bg-white/10 data-highlighted:text-white">
                                                <ImagePlus size={14} /> Change thumbnail
                                            </ContextMenuItem>
                                        </ContextMenuContent>
                                    </ContextMenu>
                                    <div className="mt-3 rounded-xl border border-white/8 bg-black/20 p-4 md:px-5">
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                            <h3 className="flex items-center gap-2 text-xs font-medium uppercase tracking-[.14em] text-white/60">
                                                <Clock3 size={14} className="text-cyan-100/65" /> Playback progress
                                            </h3>
                                            <span className="rounded-md border border-cyan-100/10 bg-cyan-100/5 px-2 py-1 text-[10px] text-cyan-100/65">Resume available</span>
                                        </div>
                                        <div className="mt-4 flex items-center justify-between gap-3 text-xs">
                                            <span className="font-medium tabular-nums text-white/75">68% watched</span>
                                        </div>
                                        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/8">
                                            <div className="h-full w-[68%] rounded-full bg-cyan-100/70" />
                                        </div>
                                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[10px] text-white/35">
                                            <span>Resume at <span className="tabular-nums text-white/60">01:18:24</span></span>
                                            <span>About <span className="tabular-nums text-white/60">38 min</span> remaining</span>
                                        </div>
                                    </div>
                                </div>
                            ) : (
                                <div className="soft-scrollbar max-h-155 space-y-2 overflow-y-auto pr-1">
                                    {listedEpisodes.map((episode, i) => {
                                        const thumbnail = episode.thumbnail || anime.backdrop;
                                        const duration = formatMinutes(episode.duration ?? 0);
                                        const episodeNumber = episode.number ?? i + 1;
                                        const lastPlaytime = episodesLastPlaytime[episode.id] ?? episode.lastPlaytime ?? 0;
                                        return (
                                            <ContextMenu key={episode.id}>
                                                <ContextMenuTrigger className="block w-full rounded-xl text-left">
                                                    <article className="flex items-center gap-3 rounded-xl border border-white/8 bg-black/15 p-3 transition hover:border-white/15 hover:bg-white/4">
                                                        <div className="relative h-16 w-28 shrink-0 overflow-hidden rounded-lg">
                                                            {thumbnail
                                                                ? <img src={thumbnail} alt={`${episode.title || `Episode ${episodeNumber}`} thumbnail`} className="absolute inset-0 size-full object-cover" />
                                                                : <AnimeArtwork className="absolute inset-0 size-full" />
                                                            }
                                                            <span className="absolute bottom-1 right-1 rounded bg-black/70 px-1 text-[9px]">
                                                                {duration}
                                                            </span>
                                                        </div>
                                                        <div className="min-w-0 flex-1">
                                                            <div className="flex items-center gap-2">
                                                                <span className="shrink-0 text-xs font-semibold tabular-nums text-cyan-100/55">{String(episodeNumber).padStart(2, "0")}</span>
                                                                <h3 className="truncate text-sm font-medium text-white/85">{episode.title || "Untitled episode"}</h3>
                                                            </div>
                                                            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-white/40">
                                                                <span className="inline-flex items-center gap-1">
                                                                    <Clock3 size={10} /> Last watched · {episode.lastWatched ? formatDateShort(episode.lastWatched) : "Never"}
                                                                </span>
                                                                <span className="inline-flex items-center gap-1">
                                                                    <Play size={10} /> {lastPlaytime > 0 ? `Resume at ${formatSeconds(lastPlaytime)}` : "Not started"}
                                                                </span>
                                                            </div>
                                                            <div className="mt-2">
                                                                <EpisodeStreamMetadata
                                                                    episode={episode}
                                                                    commonResolutionTag={commonResolutionTag}
                                                                    selectedAudioLanguage={audioLanguage}
                                                                    selectedSubtitleLanguage={subtitleLanguage}
                                                                />
                                                            </div>
                                                        </div>
                                                        {episode.filename ? (
                                                            <Button
                                                                variant="ghost"
                                                                size="icon"
                                                                title="Play episode"
                                                                onClick={() => handlePlayEpisode(episode.id)} disabled={playingEpisodeId !== null || isMarkingEpisodeAsWatched}
                                                                className="size-8 shrink-0 text-white/50 hover:bg-white/10 hover:text-white"
                                                            >
                                                                {playingEpisodeId === episode.id || (isMarkingEpisodeAsWatched && finishedEpisodeId === episode.id) ? <LoaderCircle size={13} className="animate-spin" /> : <Play size={13} />}
                                                            </Button>
                                                        ) : (
                                                            <Button
                                                                variant="ghost"
                                                                size="icon"
                                                                title="Play episode"
                                                                className="size-8 shrink-0 text-white/50 hover:bg-white/10 hover:text-white"
                                                            >
                                                                <FilePlus2 size={13} />
                                                            </Button>
                                                        )}
                                                    </article>
                                                </ContextMenuTrigger>
                                                <ContextMenuContent className="min-w-48 rounded-xl border-white/10 bg-black/80 p-1 text-white shadow-2xl backdrop-blur-xl">
                                                    <ContextMenuItem className="rounded-lg px-2 py-1.5 text-sm text-white/75 data-highlighted:bg-white/10 data-highlighted:text-white">
                                                        <ImagePlus size={14} /> Change thumbnail
                                                    </ContextMenuItem>
                                                </ContextMenuContent>
                                            </ContextMenu>
                                        )
                                    })}
                                </div>
                            )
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
                                        type="button"
                                        variant="ghost"
                                        size="xs"
                                        className="h-7 gap-1.5 rounded-lg border border-white/8 bg-white/3 px-2 text-[10px] text-white/55 hover:bg-white/8 hover:text-white"
                                    >
                                        <RefreshCcw size={11} /> Update
                                    </Button>
                                )}
                            </div>
                            {[
                                [HardDrive, "Filesize", `${filesize ? `${isMovie ? `${prettyBytes(filesize ?? 0)} (${extension})` : `${prettyBytes(filesize ?? 0)}/EP (${prettyBytes(totalFilesize ?? 0)})`}` : "No data"}`],
                                [Video, "Resolution", `${resolution ? `${resolution.tag} (${resolution.width} × ${resolution.height})` : "No data"}`],
                                [Clapperboard, "Video codec", `${videoCodec ? `${videoCodec}` : "No data"}`],
                                [Headphones, "Audio codec", `${audioCodecs ? `${audioCodecs.join(", ")}` : "No data"}`]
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
                                <div className="grid grid-cols-2 gap-2 mt-2.5">
                                    <input
                                        type="file"
                                        accept=".srt,.vtt,.ass,.ssa,.sub,.idx,.txt"
                                        className="hidden"

                                    />
                                    <Button
                                        type="button" variant="ghost" size="sm"
                                        className="cursor-pointer h-8 w-full justify-center gap-1.5 rounded-lg border border-white/8 px-2 text-[11px] text-white/50"
                                    >
                                        <FilePlus2 size={13} />
                                        Add file
                                    </Button>
                                    <Button
                                        type="button" variant="ghost" size="sm"
                                        className="cursor-pointer h-8 w-full justify-center gap-1.5 rounded-lg border border-white/8 px-2 text-[11px] text-white/50"
                                    >
                                        <Search size={13} /> Find online

                                    </Button>
                                </div>
                            </div>
                        </div>
                        <div className="mt-4 border-t border-white/8 pt-4">
                            <h3 className="mb-3 flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-white/55">
                                <Link2 size={13} className="text-cyan-100/70" />Source list
                            </h3>
                            <div className="mb-2 flex items-center gap-3 rounded-xl border border-white/8 bg-white/3 p-3">
                                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-cyan-100/10 bg-cyan-100/5 text-cyan-100/65">
                                    <Link2 size={15} />
                                </span>
                                <span className="min-w-0">
                                    <span className="block text-[9px] uppercase tracking-wider text-white/35">
                                        Sources
                                    </span>
                                    <span className="mt-1 block truncate text-xs text-white/75">
                                        {torrents.length + links.length} {torrents.length + links.length === 1 ? "source" : "sources"} added
                                    </span>
                                </span>
                            </div>
                            <Button
                                variant="ghost"
                                className="h-8 w-full justify-center gap-1.5 rounded-lg border border-white/8 px-2 text-[11px] text-white/50"
                            >
                                <Link2 size={13} />Manage sources list
                            </Button>
                        </div>
                    </aside>
                </div>

                <section className="rounded-2xl border border-white/8 bg-black/20 p-5 md:p-7 lg:col-span-2">
                    <div className="mb-4 border-b border-white/8 pb-4">
                        <h2 className="flex items-center gap-2 text-sm font-medium uppercase tracking-[.15em] text-white/70">
                            <Users size={15} className="text-cyan-100/70" />Cast
                        </h2>
                        <p className="mt-1 text-[11px] text-white/35">
                            Character portraits and their voice actors
                        </p>
                    </div>
                    <div className="grid gap-2 sm:grid-cols-2">
                        {characters.map(c =>
                            <article key={c.name} className="flex items-center gap-3 rounded-xl border border-white/8 bg-white/3 p-3">
                                <div className="flex shrink-0 gap-1.5">
                                    <div className="size-14 overflow-hidden rounded-lg border border-white/8">
                                        <AnimeArtwork className="size-full" />
                                    </div>
                                    <div className="size-14 overflow-hidden rounded-lg border border-white/8 grayscale">
                                        <AnimeArtwork className="size-full" />
                                    </div>
                                </div>
                                <div className="min-w-0 flex-1">
                                    <div className="truncate text-sm text-white/80">
                                        {c.name} <span className="ml-2 text-[9px] uppercase tracking-wider text-cyan-100/55">{c.role}</span>
                                    </div>
                                    <div className="mt-1 truncate text-xs text-white/40">
                                        Voice: {c.actor}
                                    </div>
                                    <div className="mt-1 text-[9px] text-white/25">
                                        Character · Japanese voice actor
                                    </div>
                                </div>
                            </article>
                        )}
                    </div>
                </section>
                <section className="rounded-2xl border border-white/8 bg-black/20 p-5 md:p-7 lg:col-span-2">
                    <div className="mb-4 border-b border-white/8 pb-4">
                        <h2 className="flex items-center gap-2 text-sm font-medium uppercase tracking-[.15em] text-white/70">
                            <BriefcaseBusiness size={15} className="text-cyan-100/70" />
                            Crew
                        </h2>
                        <p className="mt-1 text-[11px] text-white/35">
                            Key animation and production staff
                        </p>
                    </div>
                    <div className="grid gap-2 sm:grid-cols-2">
                        {[{ name: "Keiichiro Saito", job: "Director" }, { name: "Tomohiro Suzuki", job: "Series composition" }, { name: "Reiko Nagasawa", job: "Character design" }, { name: "Evan Call", job: "Music" }].map(p => (
                            <article key={p.name} className="flex items-center gap-3 rounded-xl border border-white/8 bg-white/3 p-3">
                                <div className="size-11 shrink-0 overflow-hidden rounded-lg">
                                    <AnimeArtwork className="size-full" />
                                </div>
                                <div>
                                    <div className="text-sm text-white/75">
                                        {p.name}
                                    </div>
                                    <div className="mt-1 text-xs text-white/40">
                                        {p.job}
                                    </div>
                                </div>
                            </article>
                        ))}
                    </div>
                </section>
                <section className="rounded-2xl border border-white/8 bg-black/20 p-5 md:p-7 lg:col-span-2">
                    <div className="mb-4 flex items-center justify-between border-b border-white/8 pb-4">
                        <div>
                            <h2 className="flex items-center gap-2 text-sm font-medium uppercase tracking-[.15em] text-white/70">
                                <MessageSquare size={15} className="text-cyan-100/70" />Reviews
                            </h2>
                            <p className="mt-1 text-[11px] text-white/35">
                                Your review and community reviews
                            </p>
                        </div>
                        <span className="text-xs text-white/30">
                            3 reviews
                        </span>
                    </div>
                    <article className="relative mb-4 overflow-hidden rounded-xl border border-amber-200/20 bg-linear-to-br from-amber-100/9 via-white/[0.035] to-transparent p-4 md:p-5">
                        <div className="absolute inset-y-0 left-0 w-1 bg-amber-200/55" />
                        <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold uppercase tracking-wider text-amber-100/80">
                                Your review
                            </span>
                            <span className="text-xs text-amber-100/70">
                                <Star size={12} className="mr-1 inline" />9 / 10
                            </span>
                        </div>
                        <p className="mt-3 text-sm leading-relaxed text-white/65">
                            A moving meditation on time and connection. Beautifully directed, with characters that stay with you.
                        </p>
                        <p className="mt-3 text-[10px] text-white/30">
                            Reviewed October 18, 2024 · Local
                        </p>
                    </article>
                    {[{ user: "starrynight", score: "10/10", text: "A beautifully paced story about time, memory, and the people we meet." }, { user: "anime_archive", score: "9/10", text: "Quietly moving, with wonderful character work and a gorgeous atmosphere." }].map(r => (
                        <article key={r.user} className="mb-2 rounded-xl border border-white/8 bg-white/3 p-4">
                            <div className="flex justify-between text-xs">
                                <span className="text-white/75">
                                    {r.user}
                                </span>
                                <span className="text-amber-100/70">
                                    ★ {r.score}
                                </span>
                            </div>
                            <p className="mt-2 text-sm leading-relaxed text-white/50">
                                {r.text}
                            </p>
                        </article>
                    ))}
                </section>
                <section className="mb-8 rounded-2xl border border-white/8 bg-black/20 p-5 md:p-7 lg:col-span-2">
                    <div className="mb-5 flex items-end justify-between gap-3">
                        <div>
                            <div className="text-xs font-medium uppercase tracking-[0.18em] text-white/40">
                                Discover
                            </div>
                            <h2 className="mt-1 text-lg font-light text-white/85">
                                Recommendations
                            </h2>
                        </div>
                        <span className="text-xs text-white/30">
                            You may also like
                        </span>
                    </div>
                    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
                        {recommendations.map((title, i) => (
                            <article key={title} className="group min-w-0">
                                <div className="aspect-2/3 w-full overflow-hidden rounded-xl border border-white/8 bg-white/5 transition duration-300 group-hover:-translate-y-1 group-hover:border-white/25">
                                    <AnimeArtwork className="size-full" />
                                </div>
                                <span className="mt-2.5 block truncate px-1 text-sm font-medium text-white/75">
                                    {title}
                                </span>
                                <span className="mt-1 flex items-center justify-between px-1 text-[11px] text-white/35">
                                    <span>{2021 + i}
                                    </span>
                                    <span className="text-cyan-100/70">
                                        ★ {8.4 + i / 10}
                                    </span>
                                </span>
                            </article>
                        ))}
                    </div>
                </section>
            </div>

            <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={handleScrollToTop}
                className="cursor-pointer absolute bottom-5 right-5 z-20 h-10 w-10 rounded-full border border-white/15 bg-zinc-900/90 text-white/70 shadow-xl backdrop-blur hover:bg-white/15 hover:text-white md:bottom-7 md:right-7"
            >
                <ArrowUp size={16} />
            </Button>
            {finishedEpisodeId !== null && (
                <ConfirmationAlert
                    open={finishedEpisodeId !== null}
                    onOpenChange={(open) => { if (!open) setFinishedEpisodeId(null); }}
                    title="Episode finished"
                    description={username ?
                        "Mark this episode as watched and update your AniList progress?" :
                        "Mark this episode as watched?"
                    }
                    actionLabel="Confirm"
                    onAction={handleMarkEpisodeAsWatched}
                />
            )}
            {openPosterSelection && (
                <AnimePosterSelectionModal
                    open={openPosterSelection}
                    onOpenChange={setOpenPosterSelection}
                    anime={anime}
                    onClose={() => setOpenPosterSelection(false)}
                />
            )}
            {openEpisodeSourceSelection && (
                <AnimeEpisodeSourceSelectionModal
                    open={openEpisodeSourceSelection}
                    onOpenChange={setOpenEpisodeSourceSelection}
                    anime={anime}
                />
            )}
            {openBackgroundSelection && (
                <AnimeBackgroundSelectionModal
                    open={openBackgroundSelection}
                    onOpenChange={setOpenBackgroundSelection}
                    anime={anime}
                    onClose={() => setOpenBackgroundSelection(false)}
                />
            )}
        </div>
    );
}

export default AnimeDetailsPage;

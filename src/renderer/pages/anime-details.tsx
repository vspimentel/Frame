import { Link, useParams, useSearchParams } from "react-router";
import { ArrowLeft, CalendarDays, Clock3, Clapperboard, Play, Star, Users, ListVideo, FolderOpen, FilePlus2, Sparkles, MessageSquare, BriefcaseBusiness, HardDrive, MonitorPlay, Languages, Video, Link2, LoaderCircle, ExternalLink, ArrowUp, Headphones, Search, RefreshCcw } from "lucide-react";
import { Button } from "#components/ui/button";
import AnimeArtwork from "#components/anime/anime-artwork";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "#components/ui/select";
import { useEffect, useMemo, useRef, useState } from "react";
import { useAppContext } from "#hooks/common/usePageContext";
import { useGetAnimeDetails } from "#hooks/services/anime/useGetAnimeDetails";
import { useScrollToTop } from "#hooks/common/useScrollToTop";
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuTrigger } from "#components/ui/context-menu";
import PosterFallback from "#components/fallbacks/poster-fallback";
import { safeParse, showToast } from "#utils/common";
import DOMPurify from "dompurify";
import AnimePosterSelectionModal from "#components/modals/anime/poster-selection";
import AnimeBackgroundSelectionModal from "#components/modals/anime/background-selection";

const characters = [{ name: "Frieren", actor: "Atsumi Tanezaki", role: "Main" }, { name: "Fern", actor: "Kana Ichinose", role: "Main" }, { name: "Stark", actor: "Chiaki Kobayashi", role: "Supporting" }];
const recommendations = ["Violet Evergarden", "The Apothecary Diaries", "To Your Eternity", "Mushishi", "Made in Abyss"];

const AnimeDetailsPage = () => {
    const { config } = useAppContext();

    const { animeId } = useParams();
    const [searchParams] = useSearchParams();

    const { data: animeDetails, isLoading, error } = useGetAnimeDetails(animeId ? parseInt(animeId) : 0);

    const anime = animeDetails?.anime;

    const { isMovie, season, genres, studios } = useMemo(() => {

        const isMovie = anime?.format && anime.format === "movie";
        const season = anime?.season && anime.seasonYear ? `${anime.season} ${anime.seasonYear}` : "Unknown";
        const genres = safeParse<string[]>(anime?.genres, []);
        const studios = safeParse<string[]>(anime?.studios, []);

        return { isMovie, season, genres, studios };
    }, [anime]);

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

    const [preferredAudio, setPreferredAudio] = useState("japanese");
    const [preferredSubtitles, setPreferredSubtitles] = useState("english");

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
                                        {config?.preferences.reviewWith === "local" ? (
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
                        <div className="mb-4 flex items-center justify-between gap-3 border-b border-white/8 pb-4">
                            <div>
                                <h2 className="flex items-center gap-2 text-sm font-medium uppercase tracking-[.15em] text-white/70">
                                    {isMovie ? <MonitorPlay size={15} className="text-cyan-100/70" /> : <ListVideo size={15} className="text-cyan-100/70" />}
                                    {isMovie ? "Feature film" : "Episodes list"}
                                </h2>
                                <p className="mt-1 text-[11px] text-white/35">
                                    {isMovie ? "Playback information" : `${anime.episodes ?? animeDetails.episodes.length} episodes`}
                                </p>
                            </div>
                        </div>
                        {isMovie ? (
                            <div className="flex flex-1 flex-col">
                                <div className="relative flex-1 overflow-hidden rounded-xl border border-white/10 bg-black/30 min-h-80">
                                    {anime.backdrop
                                        ? <img src={anime.backdrop} alt={`${anime.title} thumbnail`} className="absolute inset-0 size-full object-cover" />
                                        : <AnimeArtwork className="absolute inset-0 size-full" />
                                    }
                                    <div className="absolute inset-0 bg-linear-to-t from-black/85 via-black/20 to-black/25" />
                                    <span className="absolute left-4 top-4 rounded-md border border-white/15 bg-black/45 px-2 py-1 text-[10px] font-medium uppercase tracking-[.15em] text-white/75 backdrop-blur-sm">
                                        Feature film
                                    </span>
                                    <Button type="button" variant="ghost" size="icon" aria-label="Play movie" className="absolute left-1/2 top-1/2 size-14 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/25 bg-black/45 text-white shadow-xl backdrop-blur-md hover:bg-white/20 hover:text-white">
                                        <Play size={22} fill="currentColor" />
                                    </Button>
                                    <div className="absolute inset-x-0 bottom-0 flex flex-wrap items-end justify-between gap-4 p-5 md:p-6">
                                        <div className="min-w-0">
                                            <p className="mb-1 text-[10px] font-medium uppercase tracking-[.16em] text-cyan-100/70">Movie file</p>
                                            <h3 className="truncate text-lg font-medium text-white/90 md:text-xl">{animeDetails.episodes[0]?.title || anime.title}</h3>
                                            <p className="mt-1 text-xs text-white/55">{animeDetails.episodes[0]?.filename || "Main feature"}</p>
                                        </div>
                                        <span className="shrink-0 rounded-lg border border-white/15 bg-black/45 px-3 py-2 text-xs tabular-nums text-white/75 backdrop-blur-sm">
                                            <Clock3 size={13} className="mr-1.5 inline text-cyan-100/70" />{anime.duration ?? animeDetails.episodes[0]?.duration ?? 0} min
                                        </span>
                                    </div>
                                </div>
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
                            <div className="soft-scrollbar max-h-145 space-y-2 overflow-y-auto pr-1">
                                {animeDetails.episodes.map((e, i) => (
                                    <div key={e.title} className="space-y-2">
                                        {/* {e.kind !== "Episode" &&
                                        <div className="flex items-center gap-3 py-2">
                                            <div className="h-px flex-1 bg-violet-200/15" />
                                            <span className="shrink-0 text-[10px] font-medium uppercase tracking-[.14em] text-violet-100/65">
                                                {e.kind} · {e.title}
                                            </span>
                                            <div className="h-px flex-1 bg-violet-200/15" />
                                        </div>
                                    } */}
                                        <article key={`${e.title}-card`} className={`flex items-center gap-3 rounded-xl border p-3 transition hover:bg-white/4 ${true ? "border-white/8 bg-black/15 hover:border-white/15" : "border-violet-200/15 bg-violet-200/[0.035] hover:border-violet-200/30"}`}>
                                            <div className="relative h-16 w-28 shrink-0 overflow-hidden rounded-lg">
                                                {anime.backdrop
                                                    ? <img src={anime.backdrop} alt={`${anime.title} thumbnail`} className="absolute inset-0 size-full object-cover" />
                                                    : <AnimeArtwork className="absolute inset-0 size-full" />
                                                }
                                                <span className="absolute bottom-1 right-1 rounded bg-black/70 px-1 text-[9px]">
                                                    24:08
                                                </span>
                                            </div>
                                            <span className="w-7 shrink-0 text-xs tabular-nums text-white/35">
                                                {String(i + 1).padStart(2, "0")}
                                            </span>
                                            <div className="min-w-0 flex-1">
                                                <div className="flex items-center gap-2">
                                                    <h3 className="truncate text-sm text-white/80">{e.title}</h3>
                                                    {/* {e.kind !== "Episode" &&
                                                    <span className="shrink-0 rounded border border-violet-200/20 bg-violet-200/8 px-1.5 py-0.5 text-[9px] uppercase tracking-wider text-violet-100/70">
                                                        {e.kind}
                                                    </span>
                                                } */}
                                                </div>
                                                <p className="mt-1 truncate text-[11px] text-white/35">
                                                    {/* {e.kind === "Episode" ? `Episode ${i + 1} · 24 min` : `${e.kind} · ${e.kind === "OVA" ? "25 min" : "49 min"}`} · 1080p · Japanese audio · English subtitles */}
                                                    {`Episode ${i + 1} · 24 min · 1080p · Japanese audio · English subtitles`}
                                                </p>
                                                <p className="mt-1 text-[10px] text-white/30">
                                                    Watched · Added May {12 + i}, 2024
                                                </p>
                                            </div>
                                            <Button variant="ghost" size="icon" title="Play episode" className="size-8 shrink-0 text-white/50 hover:bg-white/10 hover:text-white">
                                                <Play size={13} />
                                            </Button>
                                        </article>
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
                                        type="button"
                                        variant="ghost"
                                        size="xs"
                                        className="h-7 gap-1.5 rounded-lg border border-white/8 bg-white/3 px-2 text-[10px] text-white/55 hover:bg-white/8 hover:text-white"
                                    >
                                        <RefreshCcw size={11} /> Update
                                    </Button>
                                )}
                            </div>
                            {[[HardDrive, "File", "3.42 GB · MKV"], [Video, "Resolution", "1920 × 1080 · 23.976 fps"], [Clapperboard, "Video codec", "H.264 · 8-bit"], [Headphones, "Audio codec", "H.264 · 8-bit"]].map(([Icon, label, value]) =>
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
                                    <div className="flex justify-between items-end">
                                        <div className="text-[10px] uppercase tracking-wider text-white/40">
                                            Audio
                                        </div>
                                        <div className="text-[8px] uppercase tracking-wider text-white/30">
                                            2 tracks
                                        </div>
                                    </div>
                                    <Select value={preferredAudio} onValueChange={(value) => setPreferredAudio(value ?? "japanese")}>
                                        <SelectTrigger className="h-9 w-full rounded-lg border-white/10 bg-white/4 text-xs text-white/75">
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="japanese">Japanese</SelectItem>
                                            <SelectItem value="english">English</SelectItem>
                                            <SelectItem value="original">Original</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div className="space-y-1.5">
                                    <div className="flex justify-between items-end">
                                        <div className="text-[10px] uppercase tracking-wider text-white/40">
                                            Subtitle
                                        </div>
                                        <div className="text-[8px] uppercase tracking-wider text-white/30">
                                            2 subtitles
                                        </div>
                                    </div>
                                    <Select value={preferredSubtitles} onValueChange={(value) => setPreferredSubtitles(value ?? "english")}>
                                        <SelectTrigger className="h-9 w-full rounded-lg border-white/10 bg-white/4 text-xs text-white/75">
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="english">English</SelectItem>
                                            <SelectItem value="spanish">Spanish</SelectItem>
                                            <SelectItem value="none">None</SelectItem>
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
                                        4 sources added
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
            {openPosterSelection && (
                <AnimePosterSelectionModal
                    open={openPosterSelection}
                    onOpenChange={setOpenPosterSelection}
                    anime={anime}
                    onClose={() => setOpenPosterSelection(false)}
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

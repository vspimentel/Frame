import { Link, useParams } from "react-router";
import { ArrowLeft, CalendarDays, Clock3, Clapperboard, Film, Play, Star, Tags, Users, ListVideo, FolderOpen, FilePlus2, Sparkles, Tv, MessageSquare, ThumbsUp, UserRound, BriefcaseBusiness, HardDrive, MonitorPlay, Languages, Subtitles, Video, Link2 } from "lucide-react";
import { Button } from "#components/ui/button";
import AnimeArtwork from "#components/anime/anime-artwork";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "#components/ui/select";
import { useState } from "react";

const episodeTitles = ["The Journey Begins", "It Didn't Have to Be Magic", "Killing Magic", "The Land Where Souls Rest", "Smells Like Trouble"];
const episodes = Array.from({ length: 28 }, (_, i) => ({ title: episodeTitles[i] ?? `Beyond the Journey · Part ${i + 1}`, kind: i === 5 ? "OVA" : i === 11 ? "Special" : "Episode" }));
const characters = [{ name: "Frieren", actor: "Atsumi Tanezaki", role: "Main" }, { name: "Fern", actor: "Kana Ichinose", role: "Main" }, { name: "Stark", actor: "Chiaki Kobayashi", role: "Supporting" }];
const recommendations = ["Violet Evergarden", "The Apothecary Diaries", "To Your Eternity", "Mushishi", "Made in Abyss"];

const AnimeDetailsPage = () => {
    const { animeId } = useParams();
    const [preferredAudio, setPreferredAudio] = useState("japanese");
    const [preferredSubtitles, setPreferredSubtitles] = useState("english");
    return <div className="soft-scrollbar mx-auto h-full w-full max-w-[1800px] overflow-y-auto p-4 text-white md:p-7">
        <section className="relative isolate min-h-122.5 overflow-hidden rounded-3xl border border-white/10 bg-zinc-950 shadow-2xl md:min-h-135">
            <AnimeArtwork className="absolute inset-0 -z-20 opacity-65" />
            <div className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,rgba(9,9,11,0.97)_0%,rgba(9,9,11,0.8)_55%,rgba(9,9,11,0.4)_100%),linear-gradient(0deg,rgba(9,9,11,0.97)_0%,transparent_70%)]" />
            <div className="relative flex min-h-122.5 flex-col justify-between md:min-h-135">
                <nav className="flex items-center justify-between p-5 md:px-8 md:pt-7">
                    <Link to="/anime" className="inline-flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-white/60 transition hover:bg-white/8 hover:text-white">
                        <ArrowLeft size={16} /> Anime library
                    </Link>
                    <span className="flex items-center gap-2 text-[10px] font-medium uppercase tracking-[.2em] text-white/40">
                        <Sparkles size={14} /> FRAME / ANIME
                    </span>
                </nav>
                <div className="flex items-end gap-6 px-6 pb-8 md:px-10 md:pb-10">
                    <AnimeArtwork className="hidden aspect-2/3 w-40 rounded-xl border border-white/15 shadow-2xl sm:block md:w-48" />
                    <div className="max-w-4xl">
                        <div className="mb-2 flex flex-wrap gap-2">
                            <span className="rounded-md border border-cyan-100/15 bg-cyan-100/8 px-2 py-1 text-[10px] text-cyan-100/80">
                                Adventure
                            </span>
                            <span className="rounded-md border border-white/10 bg-black/30 px-2 py-1 text-[10px] text-white/65">
                                Drama
                            </span>
                            <span className="rounded-md border border-white/10 bg-black/30 px-2 py-1 text-[10px] text-white/65">
                                Fantasy
                            </span>
                        </div>
                        <h1 className="text-3xl font-light tracking-tight md:text-5xl">
                            Frieren: Beyond Journey's End
                        </h1>
                        <p className="mt-4 max-w-2xl text-sm leading-7 text-white/65">
                            Long after the hero's party defeated the Demon King, an elven mage reflects on the meaning of their journey and the people she met along the way
                        </p>
                        <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-xs text-white/55">
                            <span>
                                <CalendarDays className="mr-1.5 inline" size={14} /> Fall 2023
                            </span>
                            <span>
                                <Clapperboard className="mr-1.5 inline" size={14} /> 28 episodes
                            </span>
                            <span>
                                <Clock3 className="mr-1.5 inline" size={14} /> 24 min / episode
                            </span>
                            <span>
                                <Clapperboard className="mr-1.5 inline text-cyan-100/65" size={14} /> Madhouse
                            </span>
                        </div>
                        <div className="mt-6 flex flex-wrap gap-3">
                            <Button className="h-10 gap-2 rounded-xl bg-cyan-100 px-4 text-zinc-950 hover:bg-cyan-50">
                                <Play size={15} fill="currentColor" />Play next episode
                            </Button>
                            <Button variant="ghost" className="h-10 gap-2 rounded-xl border border-white/15 bg-white/5 px-4 text-white/75 hover:bg-white/10">
                                <FolderOpen size={15} />Open folder
                            </Button>
                            <div className="flex h-10 items-center overflow-hidden rounded-xl border border-emerald-200/15 bg-emerald-300/5">
                                <div className="flex h-full items-center gap-2 border-r border-emerald-200/10 px-3">
                                    <Star size={14} fill="currentColor" className="text-amber-100/80" />
                                    <span className="text-sm font-medium tabular-nums text-white/80">
                                        9
                                    </span>
                                    <span className="text-[9px] uppercase tracking-[0.12em] text-white/35">
                                        Your rating
                                    </span>
                                </div>
                                <Button variant="ghost" className="h-full gap-2 rounded-none px-3 text-xs text-emerald-100/75 hover:bg-emerald-300/10 hover:text-emerald-50">
                                    <FilePlus2 size={13} />My review · AniList
                                </Button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </section>
        <div className="grid items-stretch gap-6 py-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:auto-rows-min">
            <div className="contents">
                <section className="rounded-2xl border border-white/8 bg-linear-to-br from-white/4.5 to-black/20 p-5 shadow-xl md:p-6 lg:col-start-1 lg:row-start-1">
                    <div className="mb-4 flex items-center justify-between gap-3 border-b border-white/8 pb-4">
                        <div>
                            <h2 className="flex items-center gap-2 text-sm font-medium uppercase tracking-[.15em] text-white/70">
                                <ListVideo size={15} className="text-cyan-100/70" /> Episodes
                            </h2>
                            <p className="mt-1 text-[11px] text-white/35">
                                Season 1 · 28 episodes
                            </p>
                        </div>
                        <Button variant="ghost" className="h-8 gap-2 rounded-lg border border-white/10 bg-white/4 text-xs text-white/60">
                            <Tv size={13} />Season 1
                        </Button>
                    </div>
                    <div className="soft-scrollbar max-h-170 space-y-2 overflow-y-auto pr-1">
                        {episodes.map((e, i) =>
                            <div key={e.title} className="space-y-2">
                                {e.kind !== "Episode" &&
                                    <div className="flex items-center gap-3 py-2">
                                        <div className="h-px flex-1 bg-violet-200/15" />
                                        <span className="shrink-0 text-[10px] font-medium uppercase tracking-[.14em] text-violet-100/65">
                                            {e.kind} · {e.title}
                                        </span>
                                        <div className="h-px flex-1 bg-violet-200/15" />
                                    </div>
                                }
                                <article key={`${e.title}-card`} className={`flex items-center gap-3 rounded-xl border p-3 transition hover:bg-white/4 ${e.kind === "Episode" ? "border-white/8 bg-black/15 hover:border-white/15" : "border-violet-200/15 bg-violet-200/[0.035] hover:border-violet-200/30"}`}>
                                    <div className="relative h-16 w-28 shrink-0 overflow-hidden rounded-lg">
                                        <AnimeArtwork className="size-full" />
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
                                            {e.kind !== "Episode" &&
                                                <span className="shrink-0 rounded border border-violet-200/20 bg-violet-200/8 px-1.5 py-0.5 text-[9px] uppercase tracking-wider text-violet-100/70">
                                                    {e.kind}
                                                </span>
                                            }
                                        </div>
                                        <p className="mt-1 truncate text-[11px] text-white/35">
                                            {e.kind === "Episode" ? `Episode ${i + 1} · 24 min` : `${e.kind} · ${e.kind === "OVA" ? "25 min" : "49 min"}`} · 1080p · Japanese audio · English subtitles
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
                        )}
                    </div>
                </section>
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
                        {[{ name: "Keiichiro Saito", job: "Director" }, { name: "Tomohiro Suzuki", job: "Series composition" }, { name: "Reiko Nagasawa", job: "Character design" }, { name: "Evan Call", job: "Music" }].map(p =>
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
                        )}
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
                    {[{ user: "starrynight", score: "10/10", text: "A beautifully paced story about time, memory, and the people we meet." }, { user: "anime_archive", score: "9/10", text: "Quietly moving, with wonderful character work and a gorgeous atmosphere." }].map(r =>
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
                    )}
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
                        {recommendations.map((title, i) =>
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
                        )}
                    </div>
                </section>
            </div>
            <aside className="contents"><section className="rounded-2xl border border-white/8 bg-linear-to-br from-white/4.5 to-black/20 p-5 lg:col-start-2 lg:row-start-1">
                <h2 className="mb-4 flex items-center gap-2 text-sm font-medium uppercase tracking-[.15em] text-white/60">
                    <HardDrive size={14} className="text-cyan-100/70" /> Video metadata
                </h2>
                {[[HardDrive, "File", "3.42 GB · MKV"], [Video, "Resolution", "1920 × 1080 · 23.976 fps"], [Clapperboard, "Video codec", "H.264 · 8-bit"], [Languages, "Audio tracks", "Japanese · English"], [Subtitles, "Subtitles", "English · Spanish"]].map(([Icon, label, value]) =>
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
                <div className="mt-4 border-t border-white/8 pt-4">
                    <h3 className="mb-3 flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-white/55">
                        <Languages size={13} className="text-cyan-100/70" />Preferred tracks
                    </h3>
                    <div className="grid gap-3">
                        <div className="space-y-1.5">
                            <div className="text-[10px] uppercase tracking-wider text-white/40">
                                Audio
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
                            <div className="text-[10px] uppercase tracking-wider text-white/40">
                                Subtitle language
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
                    </div>
                </div>
                <div className="mt-4 border-t border-white/8 pt-4">
                    <h3 className="mb-3 flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-white/55">
                        <Link2 size={13} className="text-cyan-100/70" />Source list
                    </h3>
                    <div className="flex flex-col gap-2">
                        <div className="flex items-center justify-between text-[10px] font-medium uppercase tracking-[0.14em] text-white/35">
                            <span>Download sources</span>
                            <span className="rounded border border-white/8 bg-white/5 px-1.5 py-0.5 text-[9px]">2 sources</span>
                        </div>
                        <div className="truncate text-xs text-white/75">Torrent files (1) · Download links (1)</div>
                        <Button variant="ghost" className="h-8 w-full justify-center gap-1.5 rounded-lg border border-white/8 px-2 text-[11px] text-white/50">
                            <Link2 size={13} />Manage sources list
                        </Button>
                    </div>
                </div>
            </section>
                <p className="text-[10px] text-white/25">Placeholder data · anime #{animeId}</p>
            </aside>
        </div>
    </div>
}

export default AnimeDetailsPage;
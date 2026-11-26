import { Link } from "react-router";
import { Search, Sparkles, Clapperboard, Tv, Gamepad2, Images, Settings, History, SlidersHorizontal, Plus, LayoutGrid, Grid2X2, List, AlignJustify, ArrowDownWideNarrow, ArrowUpWideNarrow, ArrowUp } from "lucide-react";
import { InputGroup, InputGroupAddon, InputGroupInput } from "#components/ui/input-group";
import { Button } from "#components/ui/button";
import AnimeArtwork from "#components/anime/anime-artwork";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "#components/ui/select";
import { useRef, useState } from "react";
import { useScrollToTop } from "#hooks/common/useScrollToTop";

const items = [
    { id: 1, title: "Frieren: Beyond Journey's End", format: "TV Series", episodes: "28 episodes", status: "Finished", year: 2023, genre: "Adventure · Drama" },
    { id: 2, title: "A Silent Voice", format: "Movie", episodes: "130 min", status: "Finished", year: 2016, genre: "Drama · Romance" },
    { id: 3, title: "Jujutsu Kaisen", format: "TV Series", episodes: "24 episodes", status: "Finished", year: 2020, genre: "Action · Supernatural" },
    { id: 4, title: "Demon Slayer: Mugen Train", format: "Movie", episodes: "117 min", status: "Finished", year: 2020, genre: "Action · Fantasy" },
    { id: 5, title: "Spy x Family", format: "TV Series", episodes: "37 episodes", status: "Releasing", year: 2022, genre: "Comedy · Action" },
    { id: 6, title: "Violet Evergarden: Eternity", format: "OVA", episodes: "90 min", status: "Finished", year: 2019, genre: "Drama" },
];
const AnimeListPage = () => {
    const [layout, setLayout] = useState("poster");
    const [sortBy, setSortBy] = useState("title");
    const [sortDirection, setSortDirection] = useState("asc");
    const scrollRef = useRef<HTMLDivElement>(null);
    const { handleScrollToTop } = useScrollToTop(scrollRef);
    const layoutItems = [
        { value: "poster", label: "Poster grid", icon: <LayoutGrid size={13} className="text-cyan-100/55" /> },
        { value: "compact", label: "Compact grid", icon: <Grid2X2 size={13} className="text-cyan-100/55" /> },
        { value: "list", label: "List", icon: <List size={13} className="text-cyan-100/55" /> },
        { value: "details", label: "Details", icon: <AlignJustify size={13} className="text-cyan-100/55" /> },
    ];
    const sortItems = [
        { value: "title", label: "Title" },
        { value: "format", label: "Entry type" },
        { value: "episodes", label: "Episodes / duration" },
        { value: "year", label: "Release year" },
    ];
    const orderedItems = [...items].sort((a, b) => {
        const left = String(a[sortBy as keyof typeof a] ?? "");
        const right = String(b[sortBy as keyof typeof b] ?? "");
        return left.localeCompare(right) * (sortDirection === "asc" ? 1 : -1);
    });
    return <div className="mx-auto flex h-full w-full max-w-[1800px] gap-6 p-5 text-white md:p-7">
        <aside className="hidden w-60 shrink-0 flex-col rounded-2xl border border-white/8 bg-black/25 p-4 shadow-2xl backdrop-blur-xl lg:flex">
            <div className="mb-9 flex items-center gap-3 px-2 pt-1">
                <div className="flex size-9 items-center justify-center rounded-xl border border-cyan-200/15 bg-cyan-300/10 text-cyan-100">
                    <Sparkles size={18} />
                </div>
                <div>
                    <div className="text-sm font-medium">
                        FRAME
                    </div>
                    <div className="text-[10px] uppercase tracking-[.2em] text-white/35">
                        Media manager
                    </div>
                </div>
            </div>
            <div className="mb-2 px-2 text-[10px] uppercase tracking-[.2em] text-white/35">
                Your library
            </div>
            <nav className="space-y-1">
                <Button render={<Link to="/" />} variant="ghost" className="h-auto w-full justify-start gap-3 rounded-xl px-3 py-2.5 text-sm text-white/50">
                    <Clapperboard size={16} />Movies
                </Button>
                <Button variant="ghost" className="h-auto w-full justify-start gap-3 rounded-xl px-3 py-2.5 text-sm text-white/50">
                    <Tv size={16} />TV shows
                </Button>
                <Button variant="ghost" className="h-auto w-full justify-start gap-3 rounded-xl border border-white/10 bg-white/8 px-3 py-2.5 text-sm text-white/90">
                    <Sparkles size={16} className="text-cyan-100/80" />Anime
                    <span className="ml-auto text-xs text-white/40">
                        {items.length}
                    </span>
                </Button>
                <Button variant="ghost" className="h-auto w-full justify-start gap-3 rounded-xl px-3 py-2.5 text-sm text-white/50">
                    <Gamepad2 size={16} />Games
                </Button>
                <Button variant="ghost" className="h-auto w-full justify-start gap-3 rounded-xl px-3 py-2.5 text-sm text-white/50">
                    <Images size={16} />Galleries
                </Button>
            </nav>
            <nav className="mt-auto space-y-1">
                <Button variant="ghost" className="w-full justify-start gap-3 text-white/50">
                    <History size={16} />History
                </Button>
                <Button variant="ghost" className="w-full justify-start gap-3 text-white/50">
                    <Settings size={16} />Settings
                </Button>
            </nav>
        </aside>
        <main className="flex min-w-0 flex-1 flex-col overflow-hidden rounded-2xl border border-white/8 bg-black/15 shadow-2xl backdrop-blur-md">
            <header className="flex flex-wrap items-end justify-between gap-4 border-b border-white/8 px-5 py-5 md:px-7 md:py-6">
                <div>
                    <div className="mb-1 text-[10px] font-medium uppercase tracking-[.22em] text-cyan-100/55">
                        Your collection
                    </div>
                    <h1 className="text-2xl font-light md:text-3xl">
                        Anime library
                    </h1>
                    <p className="mt-1.5 text-xs text-white/40">
                        Series, films, specials and more
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    <InputGroup className="h-10 w-36 rounded-xl border-white/10 bg-white/4 sm:w-64">
                        <InputGroupAddon>
                            <Search size={15} />
                        </InputGroupAddon>
                        <InputGroupInput placeholder="Search your library" />
                    </InputGroup>
                    <Button variant="ghost" size="icon" title="Filter anime" className="border border-white/10 bg-white/4 text-white/60">
                        <SlidersHorizontal size={15} />
                    </Button>
                    <Button variant="ghost" size="icon" title="Add anime" className="border border-white/10 bg-white/4 text-white/60">
                        <Plus size={16} />
                    </Button>
                </div>
            </header>
            <div className="relative flex min-h-0 flex-1">
            <div ref={scrollRef} className="soft-scrollbar min-h-0 flex-1 overflow-y-auto p-5 md:p-7">
                <div className="mb-5 flex items-center justify-between text-xs text-white/45">
                    <span>
                        <strong className="mr-2 rounded-md border border-white/8 bg-white/5 px-2 py-1 text-white/75">{items.length}</strong>titles in your library
                    </span>
                    <div className="flex items-center gap-2">
                        <Select value={layout} onValueChange={(value) => setLayout(value ?? "poster")}>
                            <SelectTrigger className="h-8 w-36 rounded-lg border-white/8 bg-white/4 px-3 text-xs text-white/75 shadow-none hover:border-white/15 hover:bg-white/8"><SelectValue>{layoutItems.find((item) => item.value === layout)?.icon}{layoutItems.find((item) => item.value === layout)?.label}</SelectValue></SelectTrigger>
                            <SelectContent>{layoutItems.map((item) => <SelectItem key={item.value} value={item.value} className="flex items-center gap-2">{item.icon}{item.label}</SelectItem>)}</SelectContent>
                        </Select>
                        <Select value={sortBy} onValueChange={(value) => setSortBy(value ?? "title")}>
                            <SelectTrigger className="h-8 w-40 rounded-lg border-white/8 bg-white/4 px-3 text-xs text-white/75 shadow-none hover:border-white/15 hover:bg-white/8"><SelectValue /></SelectTrigger>
                            <SelectContent>{sortItems.map((item) => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}</SelectContent>
                        </Select>
                        <Button type="button" variant="ghost" size="icon-sm" onClick={() => setSortDirection(sortDirection === "asc" ? "desc" : "asc")} className="h-9 w-9 border-white/8 bg-white/4 text-white/75 shadow-none hover:border-white/15 hover:bg-white/10 hover:text-white">
                            {sortDirection === "asc" ? <ArrowUpWideNarrow size={14}/> : <ArrowDownWideNarrow size={14}/>}
                        </Button>
                    </div>
                </div>
                <div className={layout === "poster" ? "grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3 md:gap-x-5 md:gap-y-8 xl:grid-cols-4 2xl:grid-cols-5" : layout === "compact" ? "grid grid-cols-3 gap-x-3 gap-y-5 sm:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-5" : "flex flex-col gap-3"}>
                    {orderedItems.map(a =>
                        <Link to={`/anime/${a.id}`} key={a.id} className={`group ${layout === "list" || layout === "details" ? `flex items-center gap-4 rounded-2xl border border-white/8 bg-white/2.5 p-3 transition hover:border-white/15 hover:bg-white/4.5 ${layout === "details" ? "items-start" : ""}` : "flex flex-col gap-3"}`}>
                            <div className={`relative overflow-hidden border border-white/10 bg-white/4 shadow-xl transition duration-300 group-hover:border-white/25 ${layout === "list" || layout === "details" ? `aspect-2/3 w-16 shrink-0 rounded-lg ${layout === "details" ? "w-20" : ""}` : "aspect-2/3 w-full rounded-xl group-hover:-translate-y-1"}`}>
                                <AnimeArtwork className="size-full" />
                                <div className="absolute inset-0 bg-linear-to-t from-black/70 via-transparent to-white/5" />
                                <span className="absolute left-2 top-2 rounded-md border border-white/10 bg-black/60 px-2 py-1 text-[10px] text-white/80">
                                    ★ 8.8
                                </span>
                            </div>
                            <div className={`min-w-0 ${layout === "list" || layout === "details" ? "flex-1" : "px-0.5"}`}>
                                <h2 className={`${layout === "list" || layout === "details" ? "text-base" : "text-sm"} truncate font-medium text-white/90`}>
                                    {a.title}
                                </h2>
                                <div className="mt-1.5 flex items-center justify-between text-[11px] text-white/40">
                                    <span>{a.episodes}</span>
                                    <span>{a.format}</span>
                                </div>
                                <div className="mt-2 h-1 overflow-hidden rounded-full bg-white/8">
                                    <div className="h-full w-2/3 rounded-full bg-cyan-100/60" />
                                </div>
                                <p className="mt-1 text-[10px] text-white/30">
                                    Episode 18 of 28
                                </p>
                            </div>
                        </Link>
                    )}
                </div>
            </div>
            <Button type="button" variant="ghost" size="icon" title="Go to top" aria-label="Go to top of anime list" onClick={handleScrollToTop} className="absolute bottom-5 right-5 z-20 h-10 w-10 rounded-full border border-white/15 bg-zinc-900/90 text-white/70 shadow-xl backdrop-blur hover:bg-white/15 hover:text-white md:bottom-7 md:right-7"><ArrowUp size={16}/></Button>
            </div>
        </main>
    </div>
}


export default AnimeListPage;

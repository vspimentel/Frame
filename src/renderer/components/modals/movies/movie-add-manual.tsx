import PosterFallback from "#components/fallbacks/poster-fallback";
import { Button } from "#components/ui/button";
import { DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "#components/ui/dialog";
import { Field, FieldLabel } from "#components/ui/field";
import { InputGroup, InputGroupAddon, InputGroupInput } from "#components/ui/input-group";
import useDebounce from "#hooks/common/useDebounce";
import { useSearchMovies } from "#hooks/services/movies/useSearchMovies";
import { CalendarDays, Clapperboard, FolderOpen, Globe, Search } from "lucide-react";
import { useState } from "react";
import { getLanguageName } from "#utils/common";

const MovieAddManualModal = () => {
    const [query, setQuery] = useState("");
    const [folder, setFolder] = useState("");
    const debouncedQuery = useDebounce(query, 500);
    const { data: movies, isLoading } = useSearchMovies(debouncedQuery);

    return (
        <DialogContent className="w-[min(92vw,640px)] gap-0 overflow-hidden rounded-2xl border border-white/10 bg-zinc-950/95 p-0 text-white shadow-2xl backdrop-blur-xl">
            <DialogHeader className="border-b border-white/10 px-6 pb-5 pt-6">
                <div className="mb-3 flex items-center gap-2 text-xs font-medium uppercase tracking-[0.18em] text-white/45"><Clapperboard size={15} /> Add movie</div>
                <DialogTitle className="text-xl font-light tracking-tight">Find a movie</DialogTitle>
                <DialogDescription className="mt-1.5 text-sm text-white/50">Search for the title, then choose its folder.</DialogDescription>
                <InputGroup className="mt-4 h-11 rounded-xl border border-white/10 bg-white/4 px-2 text-sm text-white/60">
                    <InputGroupInput value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search movie titles..." />
                    <InputGroupAddon><Search size={16} /></InputGroupAddon>
                    <InputGroupAddon align="inline-end"><span className="rounded-md border border-white/10 px-1.5 py-0.5 text-[10px] tracking-wide text-white/30">TMDB</span></InputGroupAddon>
                </InputGroup>
                <Field className="mt-3 gap-1.5">
                    <FieldLabel htmlFor="new-movie-folder">Movie folder</FieldLabel>
                    <InputGroup className="h-10 rounded-xl border border-white/10 bg-white/4 px-2 text-sm text-white/60">
                        <InputGroupAddon><FolderOpen size={15} /></InputGroupAddon>
                        <InputGroupInput id="new-movie-folder" value={folder} onChange={(event) => setFolder(event.target.value)} placeholder="Path to the movie folder" />
                    </InputGroup>
                </Field>
            </DialogHeader>
            <div className="soft-scrollbar max-h-[min(48vh,360px)] space-y-2 overflow-y-auto p-4">
                {isLoading ? Array.from({ length: 4 }, (_, i) => <div key={i} className="flex animate-pulse items-center gap-4 rounded-xl border border-white/[0.07] bg-white/2.5 p-3"><div className="aspect-2/3 w-15 rounded-lg bg-white/[0.07]" /><div className="flex-1 space-y-2"><div className="h-3 w-3/4 rounded bg-white/10" /><div className="h-2.5 w-1/2 rounded bg-white/[0.07]" /><div className="h-2.5 rounded bg-white/[0.06]" /></div><div className="h-8 w-16 rounded-lg bg-white/[0.07]" /></div>) : movies?.map((movie) => <article key={movie.id} className="flex items-center gap-4 rounded-xl border border-white/[0.07] bg-white/2.5 p-3"><div className="aspect-2/3 w-15 shrink-0 overflow-hidden rounded-lg bg-white/5">{movie.poster_path ? <img src={`https://image.tmdb.org/t/p/w500${movie.poster_path}`} alt={movie.title} className="h-full w-full object-cover" /> : <PosterFallback />}</div><div className="min-w-0 flex-1"><div className="truncate text-sm font-medium text-white/85">{movie.title}</div><div className="mt-1.5 flex items-center gap-1.5 text-xs text-white/40"><CalendarDays size={13} />{movie.release_date?.slice(0,4) || "Unknown"}<span>·</span><Globe size={13} />{movie.original_language ? getLanguageName(movie.original_language) : "Unknown"}</div><p className="mt-2 line-clamp-2 text-xs text-white/35">{movie.overview}</p></div><Button type="button" variant="ghost" size="sm" disabled={!folder.trim()} title={!folder.trim() ? "Enter a folder path first" : "Add movie"} className="rounded-lg border border-white/10 px-3 text-xs text-white/55 hover:bg-white/10 hover:text-white">Add</Button></article>)}
                {!isLoading && !movies?.length && <div className="py-8 text-center text-xs text-white/35">Search for a movie to see results.</div>}
            </div>
            <DialogFooter className="border-t border-white/10 px-6 py-3 text-[11px] text-white/35">Select a result after entering its folder path</DialogFooter>
        </DialogContent>
    );
};

export default MovieAddManualModal;

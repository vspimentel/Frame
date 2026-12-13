import { useEffect, useState } from "react";
import { Film, FolderOpen, LoaderCircle, Plus, SearchX } from "lucide-react";
import { Button } from "#components/ui/button";
import { Checkbox } from "#components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "#components/ui/dialog";
import { Field, FieldLabel } from "#components/ui/field";
import { Input } from "#components/ui/input";
import { Movie } from "#types/movies";
import { useGetMovieExtraFiles } from "#hooks/services/movies/useGetMovieExtraFiles";
import { useCreateMovieEpisodeGroup } from "#hooks/actions/movies/useCreateMovieEpisodeGroup";
import { showToast } from "#utils/common";


const MovieExtraSelectionModal = ({ open, onOpenChange, movie }: { open: boolean; onOpenChange: (open: boolean) => void; movie: Movie }) => {
    const [sectionTitle, setSectionTitle] = useState("");

    const { data: localFiles, isLoading } = useGetMovieExtraFiles(movie.id, open && !!movie.folder);

    const [selectedLocalFiles, setSelectedLocalFiles] = useState<Record<string, boolean>>({});
    const [localFileTitles, setLocalFileTitles] = useState<Record<string, string>>({});
    const [localFileNumbers, setLocalFileNumbers] = useState<Record<string, string>>({});

    useEffect(() => {
        if (!localFiles) return;
        setLocalFileTitles(() =>
            Object.fromEntries(localFiles.map((file) => [file, file.split(".").slice(0, -1).join(".")]))
        );
        setLocalFileNumbers(() =>
            Object.fromEntries(localFiles.map((file, index) => [file, String(index + 1)]))
        );
    }, [localFiles]);

    const selectedEpisodeCount = Object.values(selectedLocalFiles).filter(Boolean).length

    const createMovieEpisodeGroup = useCreateMovieEpisodeGroup();

    const handleCreateMovieEpisodeGroup = async () => {
        if (selectedEpisodeCount === 0 || !sectionTitle.trim()) return;

        const episodes = Object.entries(selectedLocalFiles)
            .filter(([_, selected]) => selected)
            .map(([file, _]) => {
                const title = localFileTitles[file] || file;
                const number = localFileNumbers[file] || "";
                return { file, title, number };
            });

        const data = {
            title: sectionTitle,
            type: "local",
            episodes,
        }

        try {
            const jsonData = JSON.stringify(data);
            const result = await createMovieEpisodeGroup.mutateAsync({ movieId: movie.id, data: jsonData });
            showToast({
                title: "Episode section created",
                message: result.message,
                type: result.success ? "success" : "error",
            });
            onOpenChange(false);

        } catch (error) {
            showToast({
                title: "Episode section was not created",
                message: error instanceof Error ? error.message : "An unexpected error occurred",
                type: "error",
            });
        }
    }


    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="grid h-[min(88vh,760px)] max-h-[88vh] w-[min(94vw,760px)] max-w-none grid-rows-[auto_auto_minmax(0,1fr)_auto] gap-0 overflow-hidden rounded-2xl border border-white/10 bg-zinc-950/95 p-0 text-white shadow-2xl backdrop-blur-xl sm:max-w-none">
                <DialogHeader className="border-b border-white/10 px-6 pb-4 pt-5 pr-14">
                    <div className="mb-2 flex items-center gap-2 text-xs font-medium uppercase tracking-[.18em] text-white/45">
                        <Film size={15} /> Movie extras
                    </div>
                    <DialogTitle className="text-xl font-light tracking-tight">Add a section</DialogTitle>
                    <DialogDescription className="mt-1 text-sm text-white/45">
                        Choose local video files to include as bonus features for <span className="text-white/75">{movie.title}</span>.
                    </DialogDescription>
                </DialogHeader>

                <div className="border-b border-white/8 px-6 py-3">
                    <Field>
                        <FieldLabel>Section title</FieldLabel>
                        <Input
                            value={sectionTitle}
                            onChange={(event) => setSectionTitle(event.target.value)}
                            placeholder="Enter a section title..."
                            className="h-9 border-white/10 bg-white/4 text-sm text-white/80 placeholder:text-white/30"
                        />
                    </Field>
                </div>

                <div className="soft-scrollbar min-h-0 overflow-y-auto p-4 md:p-5">
                    <>
                        {movie.folder && isLoading ? (
                            <div className="flex h-full min-h-56 w-full flex-col items-center justify-center gap-3 rounded-xl border border-white/8 bg-white/2.5 text-center">
                                <LoaderCircle size={20} className="animate-spin text-cyan-100/65" />
                                <p className="text-xs text-white/45">Loading local video files...</p>
                            </div>
                        ) : localFiles?.length ? (
                            <div>
                                <div className="mb-4 shrink-0">
                                    <h3 className="text-sm font-medium text-white/80">Video files in folder</h3>
                                    <p className="mt-1 truncate text-[11px] text-white/40">{movie.folder || "Movie folder not assigned"}</p>
                                </div>
                                <div className="space-y-2">
                                    {localFiles.map((file) => {
                                        const checkboxId = `local-video-${file}`;
                                        const titleId = `local-title-${file}`;
                                        const numberId = `local-episode-number-${file}`;
                                        return (
                                            <div key={file} className={`flex items-start gap-3 rounded-xl border p-3 transition-colors ${selectedLocalFiles[file] ? "border-cyan-100/25 bg-cyan-100/[0.07]" : "border-white/8 bg-white/3"}`}>
                                                <Checkbox
                                                    id={checkboxId}
                                                    checked={Boolean(selectedLocalFiles[file])}
                                                    onCheckedChange={(checked) => setSelectedLocalFiles((current) => ({ ...current, [file]: checked === true }))}
                                                    className="mt-1"
                                                />
                                                <div className="min-w-0 flex-1">
                                                    <label htmlFor={checkboxId} className="mb-2 block cursor-pointer truncate text-xs text-white/65" title={file}>{file}</label>
                                                    <div className="grid grid-cols-[6.5rem_minmax(0,1fr)] gap-2">
                                                        <Field className="min-w-0 gap-1">
                                                            <FieldLabel htmlFor={numberId}>Episode number</FieldLabel>
                                                            <Input
                                                                id={numberId}
                                                                type="number"
                                                                min={1}
                                                                value={localFileNumbers[file] || ""}
                                                                onChange={(event) => setLocalFileNumbers((current) => ({ ...current, [file]: event.target.value }))}
                                                                className="h-8 border-white/10 bg-black/15 text-xs text-white/75"
                                                            />
                                                        </Field>
                                                        <Field className="min-w-0 gap-1">
                                                            <FieldLabel htmlFor={titleId}>Episode title</FieldLabel>
                                                            <Input
                                                                id={titleId}
                                                                value={localFileTitles[file] || ""}
                                                                onChange={(event) => setLocalFileTitles((current) => ({ ...current, [file]: event.target.value }))}
                                                                className="h-8 border-white/10 bg-black/15 text-xs text-white/75"
                                                            />
                                                        </Field>
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        ) : (
                            <div className="flex h-full min-h-56 w-full flex-col items-center justify-center rounded-xl border border-white/8 bg-white/2.5 px-6 text-center">
                                <div className="mb-3 flex size-10 items-center justify-center rounded-lg border border-white/8 bg-white/4 text-white/40">
                                    <SearchX size={17} />
                                </div>
                                <h3 className="text-sm font-medium text-white/75">No video files found</h3>
                                <p className="mt-1 max-w-sm text-xs leading-relaxed text-white/40">There are no local episode files available to select.</p>
                            </div>
                        )}
                    </>
                </div>
                <DialogFooter className="items-center justify-between border-t border-white/10 px-5 py-3 md:px-6">
                    <p className="text-[11px] text-white/40">
                        {selectedEpisodeCount} {selectedEpisodeCount === 1 ? "item" : "items"} selected
                    </p>
                    <Button
                        type="button"
                        disabled={selectedEpisodeCount === 0 || !sectionTitle.trim()}
                        onClick={handleCreateMovieEpisodeGroup}
                        className="h-9 gap-2 rounded-lg bg-cyan-100 px-4 text-xs font-medium text-zinc-950 hover:bg-cyan-50 disabled:bg-white/5 disabled:text-white/25"
                    >
                        Create
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
};

export default MovieExtraSelectionModal;

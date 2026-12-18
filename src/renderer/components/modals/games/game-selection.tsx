import PosterFallback from "#components/fallbacks/poster-fallback";
import { Button } from "#components/ui/button";
import { Dialog, DialogContent, DialogHeader } from "#components/ui/dialog";
import { InputGroup, InputGroupAddon, InputGroupInput } from "#components/ui/input-group";
import { useChangeGame } from "#hooks/actions/games/useChangeGame";
import useDebounce from "#hooks/common/useDebounce";
import { useSearchGames } from "#hooks/services/games/useSearchGames";
import { Game } from "#types/game";
import { getYearFromDate, showToast } from "#utils/common";
import { BuildingComplex, CalendarDays, Gamepad2, Search } from "lucide-react";
import { useState } from "react";

const GameSelectionModal = ({ open, onOpenChange, game, onClose }: { open: boolean; onOpenChange: (open: boolean) => void; game: Game; onClose: () => void }) => {
    const [query, setQuery] = useState(game.folder || game.title || "");

    const debouncedQuery = useDebounce(query, 500);

    const { data: games, isLoading } = useSearchGames(debouncedQuery);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setQuery(e.target.value);
    };

    const changeGame = useChangeGame();
    const [selectedGameId, setSelectedGameId] = useState<number | null>(null);

    const handleSelectGame = async (igdbId: number) => {
        setSelectedGameId(igdbId);
        try {
            const result = await changeGame.mutateAsync({ gameId: game.id, igdbId });

            showToast({
                title: "Action successful",
                message: result.message,
                type: "success",
            });

            onClose();
        } catch (error) {
            showToast({
                title: "Action failed",
                message: error instanceof Error ? error.message : "An unexpected error occurred",
                type: "error",
            });
        }
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="w-[min(92vw,640px)] gap-0 overflow-hidden rounded-2xl border border-white/10 bg-zinc-950/95 p-0 text-white shadow-2xl backdrop-blur-xl">
                <DialogHeader className="border-b border-white/10 px-6 pb-5 pt-6">
                    <div className="mb-4 flex items-center gap-2 text-xs font-medium uppercase tracking-[0.18em] text-white/45">
                        <Gamepad2 size={15} /> Game match
                    </div>
                    <h2 className="text-xl font-light tracking-tight">Choose the right game</h2>
                    <p className="mt-1.5 text-sm text-white/50">Select a match for <span className="text-white/80">{game.title}</span></p>
                    <InputGroup className="mt-5 rounded-xl border border-white/10 bg-white/4 px-2 h-11 text-sm text-white/40">
                        <InputGroupInput
                            placeholder="Search other game titles..."
                            onChange={handleChange}
                            value={query || ""}
                        />
                        <InputGroupAddon>
                            <Search size={16} />
                        </InputGroupAddon>
                        <InputGroupAddon align={"inline-end"}>
                            <span className="ml-auto rounded-md border border-white/10 px-1.5 py-0.5 text-[10px] tracking-wide text-white/30">IGDB</span>
                        </InputGroupAddon>
                    </InputGroup>
                </DialogHeader>

                <div className="soft-scrollbar max-h-[min(58vh,440px)] space-y-2 overflow-y-auto p-4">
                    {isLoading ? Array.from({ length: 4 }, (_, index) => (
                        <div key={`game-result-skeleton-${index}`} className="flex animate-pulse items-center gap-4 rounded-xl border border-white/[0.07] bg-white/2.5 p-3">
                            <div className="aspect-2/3 w-15 shrink-0 rounded-lg bg-white/[0.07]" />
                            <div className="min-w-0 flex-1 space-y-2.5">
                                <div className="h-3.5 w-3/4 rounded bg-white/10" />
                                <div className="h-2.5 w-1/2 rounded bg-white/[0.07]" />
                                <div className="h-2.5 w-full rounded bg-white/6" />
                                <div className="h-2.5 w-4/5 rounded bg-white/6" />
                            </div>
                            <div className="h-8 w-16 shrink-0 rounded-lg bg-white/[0.07]" />
                        </div>
                    )) : games && games.map((game) => {
                        const releaseDate = game.first_release_date ? new Date(game.first_release_date * 1000).toISOString().split("T")[0] : null;
                        const developers = game.involved_companies ? game.involved_companies.filter((company) => company.developer).map((company) => company.company.name)[0] : null;
                        return (
                            <div
                                key={game.id}
                                className="flex w-full items-center gap-4 rounded-xl border border-white/[0.07] bg-white/2.5 p-3"
                            >
                                <div className="*:aspect-2/3 w-15 shrink-0 overflow-hidden rounded-lg bg-white/5">
                                    {game.cover?.image_id ? (
                                        <img
                                            src={`https://images.igdb.com/igdb/image/upload/t_1080p/${game.cover.image_id}.jpg`}
                                            className="h-full w-full rounded-lg object-cover border-white/10 bg-gradient-to-"
                                        />
                                    ) : (
                                        <PosterFallback type="game" />
                                    )}
                                </div>
                                <div className="min-w-0 flex-1">
                                    <div className="truncate text-sm font-medium text-white/85 transition group-hover:text-white">{game.name}</div>
                                    <div className="mt-1.5 flex items-center gap-1.5 text-xs text-white/40">
                                        <CalendarDays size={13} />
                                        {getYearFromDate(releaseDate)}
                                        <span className="px-0.5">·</span>
                                        <BuildingComplex size={13} />
                                        <span className="min-w-0 truncate">{developers || "Unknown"}</span>
                                    </div>
                                    <div className="mt-2 line-clamp-2 overflow-hidden text-xs text-white/35">{game.summary}</div>
                                </div>
                                <Button

                                    variant="ghost"
                                    size="sm"
                                    className="rounded-lg border border-white/10 px-3 py-1.5 text-xs text-white/50 hover:border-white/20 hover:bg-white/10 hover:text-white"
                                    disabled={changeGame.isPending}
                                    onClick={() => handleSelectGame(game.id)}
                                >
                                    {changeGame.isPending && game.id === selectedGameId ? "Changing..." : "Select"}
                                </Button>
                            </div>
                        )
                    }
                    )}
                </div>
                <div className="border-t border-white/10 px-6 py-3 text-center text-[11px] text-white/30">
                    Choose a result to update this movie's match
                </div>
            </DialogContent>
        </Dialog>
    )
}

export default GameSelectionModal

import { useEffect, useState } from "react";
import { TMDBEpisode } from "../../../main/types/tmdb";
import { Button } from "#components/ui/button";
import { ArrowLeft, CalendarDays, Clock3 } from "lucide-react";
import { Field, FieldLabel } from "#components/ui/field";
import { Input } from "#components/ui/input";
import { Checkbox } from "#components/ui/checkbox";
import { formatDateShort } from "#utils/common";

const EpisodeRangePanel = ({ seasonName, episodes, onBack, backLabel, selectedEpisodes, onToggleEpisode, onSelectRange }: {
    seasonName: string;
    episodes: TMDBEpisode[];
    onBack: () => void;
    backLabel: string;
    selectedEpisodes: Record<string, boolean>;
    onToggleEpisode: (episodeKey: string) => void;
    onSelectRange: (episodes: TMDBEpisode[], start: number, end: number) => void;
}) => {
    const [rangeStart, setRangeStart] = useState("1");
    const [rangeEnd, setRangeEnd] = useState(String(episodes.length));

    useEffect(() => {
        onSelectRange(episodes, 1, episodes.length);
    }, [episodes]);

    return (
        <div>
            <Button
                variant="ghost"
                size="sm"
                onClick={onBack}
                className="mb-3 -ml-2 h-8 gap-1.5 rounded-lg px-2 text-xs text-white/50 hover:bg-white/8 hover:text-white"
            >
                <ArrowLeft size={14} /> {backLabel}
            </Button>
            <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
                <div>
                    <p className="text-[10px] font-medium uppercase tracking-[.16em] text-cyan-100/55">Episode list</p>
                    <h3 className="mt-1 text-lg font-medium text-white/85">{seasonName}</h3>
                </div>
                <div className="grid w-full grid-cols-2 gap-2 sm:w-64">
                    <Field>
                        <FieldLabel htmlFor="episode-range-from">From episode</FieldLabel>
                        <Input
                            type="number"
                            min={1} max={episodes.length}
                            value={rangeStart}
                            onChange={(event) => {
                                const value = event.target.value;
                                setRangeStart(value);
                                onSelectRange(episodes, Number(value) || 1, Number(rangeEnd) || episodes.length);
                            }}
                            className="h-8 border-white/10 bg-white/4 text-xs text-white/80"
                        />
                    </Field>
                    <Field>
                        <FieldLabel htmlFor="episode-range-to">To episode</FieldLabel>
                        <Input
                            type="number"
                            min={1} max={episodes.length}
                            value={rangeEnd}
                            onChange={(event) => {
                                const value = event.target.value;
                                setRangeEnd(value);
                                onSelectRange(episodes, Number(rangeStart) || 1, Number(value) || episodes.length);
                            }}
                            className="h-8 border-white/10 bg-white/4 text-xs text-white/80"
                        />
                    </Field>
                </div>
            </div>
            <div className="space-y-1">
                {episodes.map((episode) => {
                    const episodeKey = String(episode.id);
                    const selected = Boolean(selectedEpisodes[episodeKey]);
                    return (
                        <div key={episodeKey} className={`flex min-w-0 items-center gap-3 rounded-lg border px-3 py-2 transition-colors ${selected ? "border-cyan-100/25 bg-cyan-100/[0.07]" : "border-white/6 bg-white/2.5 hover:bg-white/4.5"}`}>
                            <Checkbox checked={selected} onCheckedChange={() => onToggleEpisode(episodeKey)} />
                            <label htmlFor={episodeKey} className="flex min-w-0 flex-1 cursor-pointer items-center gap-3">
                                <span className="w-7 shrink-0 text-xs tabular-nums text-white/35">{String(episode.episode_number).padStart(2, "0")}</span>
                                <span className="min-w-0 flex-1 truncate text-xs text-white/75" title={episode.name}>{episode.name}</span>
                                <span className="hidden shrink-0 items-center gap-1 text-[10px] text-white/35 sm:inline-flex">
                                    <CalendarDays size={11} /> {formatDateShort(episode.air_date)}
                                </span>
                                <span className="hidden shrink-0 items-center gap-1 text-[10px] text-white/35 sm:inline-flex">
                                    <Clock3 size={11} />{episode.runtime} min
                                </span>
                            </label>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}

export default EpisodeRangePanel;

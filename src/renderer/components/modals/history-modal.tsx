import { useMemo, useRef, useState } from "react";
import { CalendarDays, Search, Star } from "lucide-react";
import { format } from "date-fns";
import type { DateRange } from "react-day-picker";
import { Button } from "#components/ui/button";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "#components/ui/input-group";
import { Calendar } from "#components/ui/calendar";
import { DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "#components/ui/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "#components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "#components/ui/select";
import { Activity } from "#types/history";
import { activityIcon, activityLabel, activityTone, categoryLabel, createDescription, dateHeading } from "#utils/history";
import { calculateRating, formatTime } from "#utils/common";
import { useGetActivities } from "#hooks/services/history/useGetActivities";
import PosterFallback from "#components/fallbacks/poster-fallback";
import { useAppContext } from "#hooks/common/usePageContext";
import { MAX_RATING_VALUES } from "#utils/constants";

function ActivityCard({ activity }: { activity: Activity }) {

    const { config } = useAppContext();

    const ratingSystem = config.preferences.ratingSystem || "over5";
    const maxRating = MAX_RATING_VALUES[ratingSystem || "over5"];

    const useTime = activity.timestamp.split("T")[1] !== "00:00:00.000Z";

    const Icon = activityIcon(activity);
    const tone = activityTone(activity);

    return (
        <article className="flex gap-3 rounded-xl border border-white/8 bg-white/2.5 p-3 sm:gap-4 sm:p-3.5">
            <div className="*:aspect-2/3 w-15 shrink-0 overflow-hidden rounded-lg bg-white/5">
                {activity.media.poster ? (
                    <img
                        src={activity.media.poster.includes("cache") ? activity.media.poster : `https://image.tmdb.org/t/p/w500${activity.media.poster}`}
                        alt={activity.media.title || "Unknown title"}
                        className="h-full w-full rounded-lg object-cover border-white/10 bg-gradient-to-"
                    />

                ) : (
                    <PosterFallback />
                )}
            </div>
            <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-medium ${tone}`}>
                        <Icon size={11} />{categoryLabel(activity.category)}
                    </span>
                    <span className="text-[11px] text-white/40">{activityLabel(activity.kind)}</span>
                    <span className="ml-auto shrink-0 text-[10px] text-white/35">{dateHeading(activity.timestamp)} {useTime && `· ${formatTime(activity.timestamp)}`}</span>
                </div>
                <h3 className="mt-2 truncate text-sm font-medium text-white/90" title={activity.media.title!}>{activity.media.title}</h3>
                <p className="mt-1 text-[11px] text-white/45">{createDescription(activity)}</p>
                {/* {activity.kind === "episodes-watched" && activity.episodes && (
                    <div className="mt-1.5 space-y-1">
                        {activity.episodes.map((episode) => (
                            <p key={episode.number} className="truncate text-xs text-white/50" title={`${episode.number} · ${episode.name}`}>
                                <span className="mr-1.5 font-medium text-white/65">{episode.number}</span>{episode.name}
                            </p>
                        ))}
                    </div>
                )} */}
                {activity.duration &&
                    <p className="mt-1.5 text-xs text-white/50">
                        Session duration <span className="text-white/75">{activity.duration}</span>
                    </p>
                }
                {activity.review && (
                    <div className="mt-1.5 inline-flex items-center gap-1.5 text-xs text-amber-100/80">
                        <Star size={12} className="fill-current" />{calculateRating((activity.review.rating || 0), ratingSystem) || "0.0"}<span className="text-white/35">/ {maxRating}</span>
                    </div>
                )}
            </div>
        </article>
    );
}

export default function HistoryModal() {

    const { data: activityPages, hasNextPage, isFetching, fetchNextPage } = useGetActivities(8);
    const activities = useMemo(() => activityPages?.pages.flatMap(page => page) ?? [], [activityPages]);

    const [period, setPeriod] = useState<DateRange | undefined>();
    const [search, setSearch] = useState("");

    // const matchingActivities = useMemo(() => {
    //     const query = search.trim().toLocaleLowerCase();
    //     if (!query) return activities;
    //     return activities.filter((activity) =>
    //         activity.title.toLocaleLowerCase().includes(query)
    //         || activity.episodes?.some((episode) => `${episode.number} ${episode.name}`.toLocaleLowerCase().includes(query))
    //     );
    // }, [search]);

    const scrollAreaRef = useRef<HTMLDivElement>(null);

    const handleListScroll = () => {
        const list = scrollAreaRef.current;
        if (!list || !hasNextPage || isFetching) return;

        const distanceToBottom = list.scrollHeight - list.scrollTop - list.clientHeight;
        if (distanceToBottom < 120) {
            fetchNextPage();
        }
    };

    const groups = activities.reduce<{ key: string; label: string; items: Activity[] }[]>((result, activity) => {
        const key = `${activity.timestamp} ${activity.id}`;
        const existing = result[result.length - 1];
        if (existing?.key === key) existing.items.push(activity);
        else result.push({ key, label: dateHeading(activity.timestamp), items: [activity] });
        return result;
    }, []);

    const [category, setCategory] = useState("all");

    const categoryItems: SelectItem[] = [
        { value: "all", label: "All activity" },
        { value: "movies", label: "Movies" },
        { value: "series", label: "TV shows" },
        { value: "anime", label: "Anime" },
        { value: "games", label: "Games" }
    ]

    return (
        <DialogContent className="flex h-[min(90vh,820px)] max-h-[90vh] w-[min(75vw,750px)] max-w-none flex-col gap-0 overflow-hidden border border-white/10 bg-zinc-950 p-0 text-white shadow-2xl sm:max-w-none">
            <DialogHeader className="border-b border-white/8 px-5 py-5 pr-14 sm:px-6">
                <div className="mb-1 flex items-center gap-2 text-[10px] font-medium uppercase tracking-[0.2em] text-cyan-100/55">
                    <CalendarDays size={13} /> Your activity
                </div>
                <DialogTitle className="text-xl font-light tracking-tight text-white">
                    History
                </DialogTitle>
                <DialogDescription className="text-xs text-white/40">
                    A timeline of your movies, shows, anime, and games.
                </DialogDescription>
            </DialogHeader>

            <div className="grid grid-cols-1 gap-2 border-b border-white/8 px-5 py-3 sm:grid-cols-[minmax(150px,0.8fr)_minmax(180px,1.2fr)_minmax(200px,1.2fr)] sm:px-6">
                <div>
                    <label className="mb-1 block text-[10px] font-medium uppercase tracking-wider text-white/40">
                        Activity type
                    </label>
                    <Select value={category} onValueChange={(value) => setCategory(value || "all")} items={categoryItems}>
                        <SelectTrigger className="h-9 w-full rounded-lg border-white/10 bg-white/5 text-xs text-white/75 shadow-none dark:bg-white/5">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="border-white/10 bg-zinc-950 text-white">
                            {categoryItems.map((item) => (
                                <SelectItem key={item.value} value={item.value} className="text-xs text-white/75">
                                    {item.label}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>
                <div>
                    <label htmlFor="history-search" className="mb-1 block text-[10px] font-medium uppercase tracking-wider text-white/40">Search</label>
                    <InputGroup className="h-9 border-white/10 bg-white/5 shadow-none dark:bg-white/5">
                        <InputGroupAddon className="pl-2.5 text-white/35">
                            <Search size={14} />
                        </InputGroupAddon>
                        <InputGroupInput
                            value={search}
                            placeholder="Search titles or episodes"
                            className="text-xs text-white placeholder:text-white/30"
                        />
                    </InputGroup>
                </div>
                <div>
                    <label className="mb-1 block text-[10px] font-medium uppercase tracking-wider text-white/40">Period</label>
                    <InputGroup className="h-9 border-white/10 bg-white/5 shadow-none dark:bg-white/5">
                        <InputGroupInput
                            id="history-period"
                            readOnly
                            value={period?.from ? period.to ? `${format(period.from, "LLL dd, y")} - ${format(period.to, "LLL dd, y")}` : format(period.from, "LLL dd, y") : ""}
                            placeholder="Choose date range"
                            className="text-xs text-white/75 placeholder:text-white/30"
                        />
                        <InputGroupAddon align="inline-end">
                            <Popover>
                                <PopoverTrigger render={<InputGroupButton id="history-period-picker" variant="ghost" size="icon-xs" className="text-white/55 hover:bg-white/10 hover:text-white"><CalendarDays /><span className="sr-only">Select date range</span></InputGroupButton>} />
                                <PopoverContent className="w-auto overflow-hidden border-white/10 bg-zinc-950 p-0 text-white" align="end" alignOffset={-8} sideOffset={10}>
                                    <Calendar mode="range" defaultMonth={period?.from} selected={period} onSelect={setPeriod} numberOfMonths={1} />
                                </PopoverContent>
                            </Popover>
                        </InputGroupAddon>
                    </InputGroup>
                </div>
            </div>

            <div ref={scrollAreaRef} onScroll={handleListScroll} className="soft-scrollbar min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-4 sm:px-6">
                {groups.map((group) => (
                    <section key={group.key}>
                        <div className="mb-2.5 flex items-center gap-3">
                            <h2 className="shrink-0 text-[11px] font-medium uppercase tracking-[0.12em] text-white/45">{group.label}</h2>
                            <div className="h-px flex-1 bg-white/7" />
                        </div>
                        <div className="space-y-2">{group.items.map((activity) => <ActivityCard key={activity.id} activity={activity} />)}</div>
                    </section>
                ))}
                {hasNextPage
                    ? (
                        <div className="flex h-10 items-center justify-center text-[11px] text-white/30" >
                            Scroll for more activity
                        </div>
                    ) : (
                        <div className="py-2 text-center text-[11px] text-white/30">
                            You're all caught up
                        </div>
                    )
                }
                {/* {matchingActivities.length === 0 && (
                    <div className="py-10 text-center text-sm text-white/40">No activity matches your search.</div>
                )} */}
            </div>
            <DialogFooter className="flex items-center justify-between border-t border-white/8 px-5 py-3 text-[11px] text-white/35 sm:px-6">
                <span>Showing {activities.length} activities</span>
                <Button
                    type="button" variant="ghost" size="xs"
                    className="rounded-lg border border-white/10 text-white/50 hover:border-white/20 hover:bg-white/10 hover:text-white"
                >
                    Close
                </Button>
            </DialogFooter>
        </DialogContent>
    );
}

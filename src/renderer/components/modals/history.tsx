import { useMemo, useRef, useState } from "react";
import { CalendarDays, Clock, Pencil, Plus, Search, Star, Trash2 } from "lucide-react";
import { format } from "date-fns";
import type { DateRange } from "react-day-picker";
import { Button } from "#components/ui/button";
import ConfirmationAlert from "#components/modals/confirmation-alert";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "#components/ui/input-group";
import { Calendar } from "#components/ui/calendar";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "#components/ui/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "#components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "#components/ui/select";
import { Activity, ActivityEpisode, ActivityFilters, Review } from "#types/history";
import { activityIcon, activityLabel, activityTone, categoryLabel, createDescription, dateHeading } from "#utils/history";
import { formatDuration, formatTime, showToast } from "#utils/common";
import { useGetActivities } from "#hooks/services/activity/useGetActivities";
import PosterFallback from "#components/fallbacks/poster-fallback";
import { useAppContext } from "#hooks/common/usePageContext";
import { MAX_RATING_VALUES } from "#utils/constants";
import LocalReviewModal from "./local-review";
import { useDeleteActivity } from "#hooks/actions/history/useDeleteActivity";
import { calculateRating } from "#utils/details";
import { useAskAlert } from "#hooks/common/useAskAlert";
import { Media, MediaListed } from "#types/common";

function ActivityCard({ activity, onManageReview, onDeleteActivity }: { activity: Activity; onManageReview: (activity: Activity) => void; onDeleteActivity: (activity: Activity) => void }) {
    const { config } = useAppContext();
    const [showAllEpisodes, setShowAllEpisodes] = useState(false);

    const ratingSystems = {
        movie: config.moviePreferences.ratingSystem,
        anime: config.animePreferences.ratingSystem,
        series: config.tvPreferences?.ratingSystem,
    }

    const ratingSystem = ratingSystems[activity.category as keyof typeof ratingSystems] || "over5";
    const maxRating = MAX_RATING_VALUES[ratingSystem || "over5"];

    const useTime = activity.timestamp.split("T")[1] !== "00:00:00.000Z";

    const Icon = activityIcon(activity);
    const tone = activityTone(activity);

    const reviewSiteId = activity.category === "movie" ? activity.letterboxdId :
        activity.category === "anime" ? activity.anilistId : undefined;

    const episodeList = activity.episodes?.filter((episode) => !!episode.id);
    const hasCollapsedEpisodes = (episodeList?.length ?? 0) > 5 && !showAllEpisodes;

    const renderEpisode = (episode: ActivityEpisode, index: number, total: number) => (
        <li key={episode.id} className="relative min-h-6 pb-1 pl-4 last:pb-0">
            {index < total - 1 && (
                <span className="absolute -bottom-2 left-[2.5px] top-2.75 w-px bg-cyan-100/20" />
            )}
            <span className="absolute left-0 top-1.25 size-1.5 rounded-full bg-cyan-100/70 ring-2 ring-zinc-900" />
            <p className="flex min-w-0 items-baseline gap-1.5 truncate text-[11px] leading-4">
                <span className="shrink-0 font-medium tabular-nums text-white/65">{activity.category === 'tv' && `S${episode.season}-`}{episode.number}</span>
                <span className="truncate text-white/50" title={episode.title}>{episode.title}</span>
            </p>
        </li>
    );

    const addEpisodeList = activity.kind === "episodes-watched" && episodeList

    return (
        <article className="flex gap-3 rounded-xl border border-white/8 bg-white/2.5 p-3 sm:gap-4 sm:p-3.5">
            <div className="aspect-2/3 w-18 shrink-0 self-start overflow-hidden rounded-lg bg-white/5">
                {activity.media.poster ? (
                    <img
                        src={activity.media.poster.includes("cache") || activity.media.poster.includes("http")
                            ? activity.media.poster
                            : `https://image.tmdb.org/t/p/w500${activity.media.poster}`
                        }
                        className="h-full w-full rounded-lg object-cover border border-white/10 bg-linear-to-b "
                    />

                ) : (
                    <PosterFallback type={activity.category} />
                )}
            </div>
            <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-medium ${tone}`}>
                        <Icon size={11} />{categoryLabel(activity.category)}
                    </span>
                    <span className="text-[11px] text-white/40">{activityLabel(activity.kind)}</span>
                    <span className="ml-auto shrink-0 flex items-center gap-1">
                        <div className="text-[10px] text-white/35 h-7 mr-1 flex items-center whitespace-nowrap">
                            {dateHeading(activity.timestamp)} {useTime && `· ${formatTime(activity.timestamp)}`}
                        </div>
                        {!reviewSiteId && (
                            <>
                                <Button
                                    variant="ghost" size="icon-xs"
                                    title={activity.review ? "Edit review" : "Add review"}
                                    className="-mr-1 -mt-1 size-7 shrink-0 rounded-lg text-white/35 hover:bg-cyan-400/10 hover:text-cyan-200"
                                    onClick={() => onManageReview(activity)}
                                >
                                    {activity.review
                                        ? (<Pencil size={10} />)
                                        : (<Plus size={14} />)
                                    }
                                </Button>
                                <Button
                                    variant="ghost" size="icon-xs"
                                    title="Delete activity"
                                    className="-mr-1 -mt-1 size-7 shrink-0 rounded-lg text-white/35 hover:bg-rose-400/10 hover:text-rose-200"
                                    onClick={() => onDeleteActivity(activity)}
                                >
                                    <Trash2 size={14} />
                                </Button>

                            </>
                        )}
                    </span>
                </div>
                <h3 className="mt-2 truncate text-sm font-medium text-white/90" title={activity.media.title || (activity.media as MediaListed).folder || "Unknown"}>{activity.media.title || (activity.media as MediaListed).folder || "Unknown"}</h3>
                <p className="mt-1 text-[11px] text-white/45">{createDescription(activity)}</p>
                {addEpisodeList && (
                    <ol className="mt-2 ml-0.5">
                        {hasCollapsedEpisodes ? (
                            <>
                                {episodeList!.slice(0, 2).map((episode, index) => renderEpisode(episode, index, 5))}
                                <li className="relative min-h-6 pb-1 pl-4 flex">
                                    <span className="absolute -bottom-2 left-[2.5px] top-2.75 w-px bg-cyan-100/20" />
                                    <span className="absolute left-0 top-1.25 size-1.5 rounded-full border border-cyan-100/45 bg-zinc-900 ring-2 ring-zinc-900" />
                                    <p
                                        onClick={() => setShowAllEpisodes(true)}
                                        className="cursor-pointer flex min-w-0 items-baseline gap-1.5 text-cyan-100/65 truncate text-[11px] leading-4 transition-colors hover:text-cyan-50 hover:underline">
                                        <span className="shrink-0 font-medium">{episodeList!.length - 4} episodes more</span>
                                    </p>
                                </li>
                                {episodeList!.slice(-2).map((episode, index) => renderEpisode(episode, index + 3, 5))}
                            </>
                        ) : (
                            episodeList?.map((episode, index) => renderEpisode(episode, index, episodeList.length))
                        )}
                    </ol>
                )}
                {activity.duration &&
                    <div className="mt-1.5 inline-flex items-center gap-1.5 text-xs text-white/75">
                        <Clock size={12} /> Duration: <span className="text-white">{formatDuration(activity.duration)}</span>
                    </div>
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

export default function HistoryModal({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {

    const [period, setPeriod] = useState<DateRange | undefined>(undefined);
    const [filters, setFilters] = useState<ActivityFilters>({
        category: "all",
        query: "",
        startDate: "",
        endDate: ""
    })

    const { data: activityPages, hasNextPage, isFetching, fetchNextPage } = useGetActivities(8, filters);
    const activities = useMemo(() => activityPages?.pages.flatMap(page => page) ?? [], [activityPages]);

    const scrollAreaRef = useRef<HTMLDivElement>(null);

    const handleListScroll = () => {
        const list = scrollAreaRef.current;
        if (!list || !hasNextPage || isFetching) return;
        const distanceToBottom = list.scrollHeight - list.scrollTop - list.clientHeight;
        if (distanceToBottom < 120) fetchNextPage();
    };

    const groups = activities.reduce<{ key: string; label: string; items: Activity[] }[]>((result, activity) => {
        const key = `${activity.timestamp} ${activity.id}`;
        const existing = result[result.length - 1];
        if (existing?.key === key) existing.items.push(activity);
        else result.push({ key, label: dateHeading(activity.timestamp), items: [activity] });
        return result;
    }, []);

    const categoryItems: SelectItem[] = [
        { value: "all", label: "All activity" },
        { value: "movie", label: "Movies" },
        { value: "series", label: "TV shows" },
        { value: "anime", label: "Anime" },
        { value: "game", label: "Games" }
    ]

    const [openLocalReview, setOpenLocalReview] = useState(false);
    const [selectedReview, setSelectedReview] = useState<Review | undefined>(undefined);
    const [media, setMedia] = useState<Media | undefined>(undefined);
    const [activity, setActivity] = useState<Activity | undefined>(undefined);

    const handleOpenLocalReview = (activity: Activity) => {
        setSelectedReview(activity.review);
        setMedia(activity.media);
        setActivity(activity);
        setOpenLocalReview(true);
    };


    const { ask: confirmAsk, alertProps: confirmAlertProps } = useAskAlert("confirm");

    const deleteActivity = useDeleteActivity();

    const handleDeleteActivity = async (activity: Activity) => {
        const confirmAnswer = await confirmAsk();
        if (confirmAnswer !== 'confirm') return;
        try {
            const result = await deleteActivity.mutateAsync({ activity, type: activity.category });
            showToast({
                title: "Activity deleted",
                message: result.message,
                type: result.success ? "success" : "error",
            });
        } catch (error) {
            showToast({
                title: "Could not delete activity",
                message: error instanceof Error ? error.message : "An unexpected error occurred",
                type: "error",
            });
        }
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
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
                        <Select value={filters.category} onValueChange={(value) => setFilters({ ...filters, category: value || "all" })} items={categoryItems}>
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
                                value={filters.query}
                                onChange={(e) => setFilters({ ...filters, query: e.target.value })}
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
                                    <PopoverTrigger render={
                                        <InputGroupButton
                                            variant="ghost" size="icon-xs"
                                            className="text-white/55 hover:bg-white/10 hover:text-white"
                                        >
                                            <CalendarDays /><span className="sr-only">Select date range</span>
                                        </InputGroupButton>
                                    }
                                    />
                                    <PopoverContent className="w-auto overflow-hidden border-white/10 bg-zinc-950 p-0 text-white" align="end" alignOffset={-8} sideOffset={10}>
                                        <Calendar
                                            mode="range"
                                            defaultMonth={period?.from}
                                            selected={period}
                                            onSelect={(range) => {
                                                setPeriod(range);
                                                setFilters({
                                                    ...filters,
                                                    startDate: range?.from?.toISOString() || undefined,
                                                    endDate: range?.to?.toISOString() || undefined
                                                });
                                            }}
                                            numberOfMonths={1}
                                        />
                                    </PopoverContent>
                                </Popover>
                            </InputGroupAddon>
                        </InputGroup>
                    </div>
                </div>

                <div ref={scrollAreaRef} onScroll={handleListScroll} className="soft-scrollbar min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-4 sm:px-6">
                    {groups.length > 0 ? (
                        <>
                            {groups.map((group) => (
                                <section key={group.key}>
                                    <div className="mb-2.5 flex items-center gap-3">
                                        <h2 className="shrink-0 text-[11px] font-medium uppercase tracking-[0.12em] text-white/45">{group.label}</h2>
                                        <div className="h-px flex-1 bg-white/7" />
                                    </div>
                                    <div className="space-y-2">
                                        {group.items.map((activity) => (
                                            <ActivityCard
                                                key={activity.id}
                                                activity={activity}
                                                onManageReview={() => handleOpenLocalReview(activity)}
                                                onDeleteActivity={() => handleDeleteActivity(activity)}
                                            />
                                        ))}
                                    </div>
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
                        </>
                    ) : (
                        <div className="py-10 text-center text-sm text-white/40">No activity matches your search.</div>
                    )}
                </div>
                <DialogFooter className="flex items-center justify-between border-t border-white/8 px-5 py-3 text-[11px] text-white/35 sm:px-6">
                    <span>Showing {activities.length} activities</span>
                    <Button
                        variant="ghost" size="xs"
                        className="rounded-lg border border-white/10 text-white/50 hover:border-white/20 hover:bg-white/10 hover:text-white"
                    >
                        Close
                    </Button>
                </DialogFooter>
            </DialogContent>
            {media && openLocalReview && (
                <LocalReviewModal
                    open={openLocalReview}
                    onOpenChange={setOpenLocalReview}
                    media={media}
                    type={activity?.category || "movie"}
                    review={selectedReview}
                    activity={activity}
                    onClose={() => {
                        setOpenLocalReview(false)
                        setSelectedReview(undefined)
                    }}
                />)}
            {confirmAlertProps.open && (
                <ConfirmationAlert
                    open={confirmAlertProps.open}
                    onOpenChange={confirmAlertProps.onOpenChange}
                    title="Delete this activity?"
                    description="This will remove this activity from your activity history."
                    actionLabel="Delete activity"
                    destructive
                    onAction={confirmAlertProps.onAction}
                />
            )}
        </Dialog>
    );
}

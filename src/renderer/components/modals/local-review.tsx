import { useState } from "react";
import { CalendarDays, Minus, Plus, Star } from "lucide-react";
import { Movie } from "#types/movies";
import { Button } from "#components/ui/button";
import { Calendar } from "#components/ui/calendar";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "#components/ui/dialog";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "#components/ui/input-group";
import { Popover, PopoverContent, PopoverTrigger } from "#components/ui/popover";
import { Textarea } from "#components/ui/textarea";
import { useAppContext } from "#hooks/common/usePageContext";
import { MAX_RATING_VALUES } from "#utils/constants";
import { formatDate, showToast } from "#utils/common";
import { Field, FieldLabel } from "#components/ui/field";
import { useHoldAction } from "#hooks/common/useHoldAction";
import { useSaveLocalReview } from "#hooks/actions/history/useSaveLocalReview";
import { useUpdateLocalReview } from "#hooks/actions/history/useUpdateLocalReview";
import { Activity, Review } from "#types/history";
import { calculateRating, convertRating } from "#utils/details";
import { Media } from "#types/common";
import { Anime } from "#types/anime";
import { TvShow } from "#types/tv";
import { Game } from "#types/game";
export default function LocalReviewModal({ open, onOpenChange, media, type, review, activity, reviewForId, onClose }: { open: boolean; onOpenChange: (open: boolean) => void; media: Media; type: string, review?: Review; activity?: Activity; reviewForId?: number; onClose: () => void }) {
    const { config } = useAppContext();

    const ratingSystems = {
        movie: config.moviePreferences.ratingSystem,
        anime: config.animePreferences.ratingSystem,
        tv: config.tvPreferences?.ratingSystem,
    }

    const mediaApiIds = {
        movie: (media as Movie).tmdbId,
        anime: (media as Anime).anilistId,
        tv: (media as TvShow).tmdbId,
        game: (media as Game).igdbId,
    }

    const [reviewForm, setReviewForm] = useState({
        rating: review ? Number(calculateRating((review.rating || 0), ratingSystems[type as keyof typeof ratingSystems])) : 0,
        date: review ? new Date(review.date) || new Date() : new Date(),
        review: review ? review.review || "" : "",
    });

    const ratingSystem = ratingSystems[type as keyof typeof ratingSystems] || "over5";

    const maxRating = MAX_RATING_VALUES[ratingSystem] || 5;
    const ratingStep = ratingSystem === "over100" ? 1 : 0.5;

    const handleIncreaseRating = useHoldAction({
        onHold: () => setReviewForm((current) => current.rating >= maxRating ? current : ({ ...current, rating: Math.min(maxRating, Number((current.rating + ratingStep).toFixed(2))) })),
        delay: 400,
        interval: 50,
    });

    const handleDecreaseRating = useHoldAction({
        onHold: () => setReviewForm((current) => current.rating <= 0 ? current : ({ ...current, rating: Math.max(0, Number((current.rating - ratingStep).toFixed(2))) })),
        delay: 400,
        interval: 50,
    });

    const [month, setMonth] = useState(new Date());
    const [openCalendar, setOpenCalendar] = useState(false);

    const saveLocalReview = useSaveLocalReview();
    const updateLocalReview = useUpdateLocalReview();

    const handleSaveReview = async () => {
        const reviewData = {
            id: review?.id || undefined,
            mediaId: media.id,
            mediaApiId: mediaApiIds[type as keyof typeof mediaApiIds] || media.id,
            type: type,
            rating: convertRating(reviewForm.rating, ratingSystem),
            review: reviewForm.review,
            date: reviewForm.date.toISOString(),
        } as Review;

        try {
            let result;
            if (review?.id) {
                result = await updateLocalReview.mutateAsync({ type: type, review: reviewData });
            } else {
                result = await saveLocalReview.mutateAsync({ type: type, review: reviewData, activityId: activity?.id, reviewForId: reviewForId });
            }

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
            <DialogContent className="grid max-h-[90vh] w-[min(94vw,560px)] max-w-none grid-rows-[auto_minmax(0,1fr)_auto] gap-0 overflow-hidden rounded-2xl border border-white/10 bg-zinc-950 p-0 text-white shadow-2xl sm:max-w-none">
                <DialogHeader className="border-b border-white/8 px-6 py-5 pr-14">
                    <div className="mb-2 flex items-center gap-2 text-xs font-medium uppercase tracking-[0.18em] text-white/45"><Star size={15} /> Local review</div>
                    <DialogTitle className="text-xl font-light tracking-tight">Review {media.title}</DialogTitle>
                    <DialogDescription className="text-sm text-white/45">Record your rating and thoughts about this media.</DialogDescription>
                </DialogHeader>

                <div className="space-y-5 overflow-y-auto px-6 py-5">
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <Field>
                            <FieldLabel>
                                Rating <span className="text-white/35">(0-{maxRating})</span>
                            </FieldLabel>
                            <InputGroup className="border-white/10 bg-white/5 ">
                                <InputGroupAddon align="inline-start" >
                                    <InputGroupButton

                                        size="icon-xs"
                                        disabled={reviewForm.rating <= 0}
                                        className="text-white/55 hover:bg-white/10 hover:text-white disabled:pointer-events-auto"
                                        {...handleDecreaseRating}>
                                        <Minus />
                                    </InputGroupButton>
                                </InputGroupAddon>
                                <InputGroupInput
                                    type="text"
                                    readOnly
                                    value={`${reviewForm.rating.toFixed(ratingStep === 0.5 ? 1 : 0)} / ${maxRating.toFixed(ratingStep === 0.5 ? 1 : 0)}`}
                                    className="text-center text-sm tabular-nums text-white"
                                />
                                <InputGroupAddon align="inline-end" className="shrink-0">
                                    <InputGroupButton

                                        size="icon-xs"
                                        disabled={reviewForm.rating >= maxRating}
                                        className="text-white/55 hover:bg-white/10 hover:text-white disabled:pointer-events-auto"
                                        {...handleIncreaseRating}
                                    >
                                        <Plus />
                                    </InputGroupButton>
                                </InputGroupAddon>
                            </InputGroup>
                        </Field>
                        <label className="space-y-2 text-xs text-white/55">
                            <span className="block">Watched date</span>
                            <InputGroup className="border-white/10 bg-white/5 dark:bg-white/5">
                                <InputGroupInput
                                    readOnly value={formatDate(reviewForm.date.toDateString())}
                                    placeholder="Choose a date"
                                    className="text-sm text-white/75 placeholder:text-white/30"
                                />
                                <InputGroupAddon align="inline-end">
                                    <Popover open={openCalendar} onOpenChange={setOpenCalendar}>
                                        <PopoverTrigger
                                            render={
                                                <InputGroupButton id="local-review-date" variant="ghost" size="icon-xs" className="text-white/55 hover:bg-white/10 hover:text-white">
                                                    <CalendarDays /><span className="sr-only">Select date</span>
                                                </InputGroupButton>
                                            }
                                        />
                                        <PopoverContent className="w-auto overflow-hidden border-white/10 bg-zinc-950 p-0 text-white" align="end" alignOffset={-8} sideOffset={10}>
                                            <Calendar
                                                mode="single"
                                                selected={reviewForm.date}
                                                month={month}
                                                onMonthChange={setMonth}
                                                onSelect={(selected) => {
                                                    setReviewForm({ ...reviewForm, date: selected || new Date() });
                                                    setOpenCalendar(false)
                                                }}
                                            />
                                        </PopoverContent>
                                    </Popover>
                                </InputGroupAddon>
                            </InputGroup>
                        </label>
                    </div>
                    <label className="block space-y-2 text-xs text-white/55">
                        <span className="block">Review</span>
                        <Textarea
                            placeholder="Write your thoughts about the movie…"
                            className="soft-scrollbar h-36 min-h-36 max-h-36 field-sizing-fixed resize-none overflow-y-auto rounded-xl border-white/10 bg-white/5 text-sm text-white placeholder:text-white/25 dark:bg-white/5"
                            onChange={(e) => setReviewForm({ ...reviewForm, review: e.target.value })}
                            value={reviewForm.review}
                        />
                    </label>
                </div>

                <DialogFooter className="flex items-center justify-end border-t border-white/8 px-5 py-3 text-[11px] text-white/35 sm:px-6">
                    <Button
                        variant="ghost" size="xs"
                        className="rounded-lg border border-white/10 text-white/50 hover:border-white/20 hover:bg-white/10 hover:text-white"
                        onClick={handleSaveReview}
                    >
                        {review ? "Update review" : "Save review"}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

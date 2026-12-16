import { Activity, ActivityKind } from "#types/history";
import { Check, Clock3, Download, Film, Sparkles, Trash2, Trophy, Tv } from "lucide-react";

export const categoryLabel = (category: Activity["category"]) => ({
    movie: "Movie",
    tv: "TV series",
    anime: "Anime",
    game: "Game",
}[category]);

export const activityLabel = (kind: ActivityKind) => ({
    "movie-watched": "Movie watched",
    "episodes-watched": "Episodes watched",
    "series-completed": "Series completed",
    "game-installed": "Game installed",
    "game-uninstalled": "Game uninstalled",
    "game-session": "Game played",
    "game-finished": "Game completed",
    "game-completed": "Game finished",
}[kind]);

export const activityIcon = (activity: Activity) => {
    if (activity.category === "movie") return Film;
    if (activity.category === "anime") return Sparkles;
    if (activity.category === "tv") return Tv;
    if (activity.kind === "game-installed") return Download;
    if (activity.kind === "game-uninstalled") return Trash2;
    if (activity.kind === "game-session") return Clock3;
    if (activity.kind === "game-finished") return Check;
    return Trophy;
};

export const activityTone = (activity: Activity) => {
    if (activity.category === "movie") return "text-cyan-100/75 bg-cyan-200/8 border-cyan-100/12";
    if (activity.category === "anime") return "text-violet-200/80 bg-violet-300/8 border-violet-200/12";
    if (activity.category === "tv") return "text-sky-200/80 bg-sky-300/8 border-sky-200/12";
    if (activity.kind === "game-installed" || activity.kind === "game-completed") return "text-emerald-200/80 bg-emerald-300/8 border-emerald-200/12";
    if (activity.kind === "game-uninstalled") return "text-rose-200/75 bg-rose-300/8 border-rose-200/12";
    if (activity.kind === "game-finished") return "text-amber-100/80 bg-amber-200/8 border-amber-100/12";
    return "text-white/65 bg-white/5 border-white/10";
};

export const dateHeading = (dateString: string) => {
    const date = new Date(dateString);
    const today = new Date();
    const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const startOfDate = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    const dayDifference = Math.round((startOfToday.getTime() - startOfDate.getTime()) / 86_400_000);
    if (dayDifference === 0) return "Today";
    if (dayDifference === 1) return "Yesterday";
    return new Intl.DateTimeFormat(undefined, { month: "long", day: "numeric", year: "numeric" }).format(date);
};


export const createDescription = (activity: Activity) => {
    let description = "";
    if (activity.kind === "movie-watched")
        description = `Movie watched ${activity.review ? "· Personal rating" : "· Not rated"} ${activity.review?.review ? "· Review written" : ""}`;
    else if (activity.kind === "episodes-watched") {
        const firstEpisode = activity.episodes![0].number;
        const lastEpisode = activity.episodes![activity.episodes!.length - 1].number;

        const firstEpisodeSeason = activity.episodes![0].season ? `S${activity.episodes![0].season}-` : "";
        const lastEpisodeSeason = activity.episodes![activity.episodes!.length - 1].season ? `S${activity.episodes![activity.episodes!.length - 1].season}-` : "";

        const progress = activity.episodes!.length > 1
            ? `${firstEpisodeSeason}${firstEpisode} - ${lastEpisodeSeason}${lastEpisode}`
            : `${firstEpisodeSeason}${firstEpisode}`;

        description = `${activity.episodes!.length > 1 ? "Episodes" : "Episode"} ${progress} watched`;
    }
    else if (activity.kind === "series-completed")
        description = `Series completed ${activity.review ? "· Personal rating" : "· Not rated"} ${activity.review?.review ? "· Review written" : ""}`;
    else if (activity.kind === "game-installed")
        description = "Added to your game library · PC";
    else if (activity.kind === "game-uninstalled")
        description = "Removed from your game library · PC";
    else if (activity.kind === "game-session")
        description = `Play session · ${activity.duration} · PC`;
    else if (activity.kind === "game-completed")
        description = "Main story finished · Completion milestone";
    else if (activity.kind === "game-finished")
        description = "All achievements unlocked · 100% completion";
    return description;
}
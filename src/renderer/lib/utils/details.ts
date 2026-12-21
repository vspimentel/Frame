
import { SelectItem } from "#components/ui/select";
import { Resolution } from "#types/common";
import { getLanguageName } from "./common";

export const DEFAULT_RESOLUTION: Resolution = { width: 0, height: 0, tag: "unknown" };
export function normalizeTitle(title: string): string {
    return title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, ' ')
        .trim();
}

const PLACEHOLDERS = new Set(["", "{}", "[]", "null", "unknown"]);

export function mostFrequent(items: string[]): string | null {
    if (items.length === 0) return null;

    const valid = items.filter((i): i is string => !!i && !PLACEHOLDERS.has(i.trim().toLowerCase()));

    const counts = new Map<string, number>();
    let maxCount = 0;
    let mostFrequent: string | null = null;

    for (const item of valid) {
        const count = (counts.get(item) ?? 0) + 1;
        counts.set(item, count);

        if (count > maxCount) {
            maxCount = count;
            mostFrequent = item;
        }
    }

    return mostFrequent;
}

export function formatDuration(runtime: number | null): string | null {
    if (!runtime || runtime <= 0) return null;
    return `${String(Math.floor(runtime / 60)).padStart(2, "0")}h ${(runtime % 60).toString().padStart(2, "0")}m`;
}
export function getExtension(filename: string | null): string {
    if (!filename) return "Unknown";
    const dot = filename.lastIndexOf(".");
    return dot > 0 ? filename.slice(dot + 1).toUpperCase() : "Unknown";
}

export function languageLabel(language: string): string {
    const base = language.split("-")[0];
    return base === "und" ? "Unknown" : getLanguageName(base) || language;
}

export function toLanguageItem(language: string): SelectItem {
    return {
        value: language,
        label: languageLabel(language),
    };
}

const uniqueByValue = (items: SelectItem[]) =>
    items.filter((item, i) => items.findIndex(o => o.value === item.value) === i);

export function buildSubtitleItems(embedded: string[], fileLanguages: string[]): SelectItem[] {
    return uniqueByValue([
        { value: "none", label: "None" },
        ...embedded.map(toLanguageItem),
        ...fileLanguages.map(language => ({ value: language, label: `${languageLabel(language)} (File)` })),
    ]);
}

export function calculateRating(rating: number, ratingSystem: string): string {
    if (ratingSystem === "over5") {
        return (rating / 20).toFixed(1);
    } else if (ratingSystem === "over10") {
        return (rating / 10).toFixed(1);
    } else if (ratingSystem === "over100") {
        return String(rating);
    } else {
        return "Unknown";
    }
}

export function convertRating(rating: number, ratingSystem: string): number {
    if (ratingSystem === "over5") {
        return rating * 20;
    } else if (ratingSystem === "over10") {
        return rating * 10;
    } else if (ratingSystem === "over100") {
        return rating;
    } else {
        return 0;
    }
}


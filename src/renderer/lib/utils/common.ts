import { toast } from "#components/ui/toast"
import { clsx, type ClassValue } from "clsx"
import langs from "langs";
import { twMerge } from "tailwind-merge"
import { COUNTRY_NAMES, LANGUAGE_NAMES } from "./constants";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function showToast({ title, message, type = "info" }: { title: string; message?: string; type?: "success" | "error" | "info" }) {
  toast.add({
    title,
    description: message,
    type,
  });
}

export function formatDate(dateString: string | null): string {
  if (!dateString) return "Unknown";

  const date = new Date(dateString);
  if (isNaN(date.getTime())) return "Unknown";

  return date.toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" });
}

export function formatDateShort(dateString: string | null): string {
  if (!dateString) return "Unknown";

  const date = new Date(dateString);
  if (isNaN(date.getTime())) return "Unknown";

  return date.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

export function formatTime(dateString: string) {
  if (!dateString) return "Unknown";

  const date = new Date(dateString);
  if (isNaN(date.getTime())) return "Unknown";

  return date.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
}

export function formatMinutes(minutes: number): string {
  if (minutes < 0 || isNaN(minutes)) return "Unknown";

  const hrs = Math.floor(minutes / 60);
  const mins = Math.floor(minutes % 60);
  const formattedTime = [
    hrs > 0 ? String(hrs).padStart(2, '0') : null,
    String(mins).padStart(2, '0'),
    String(0).padStart(2, '0')
  ].filter(Boolean).join(':');
  return formattedTime;
}

export function formatSeconds(seconds: number): string {
  if (seconds < 0 || isNaN(seconds)) return "Unknown";

  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);

  const formattedTime = [
    hrs > 0 ? String(hrs).padStart(2, '0') : null,
    String(mins).padStart(2, '0'),
    String(secs).padStart(2, '0')
  ].filter(Boolean).join(':');

  return formattedTime;
}

export function getYearFromDate(dateString: string | null): string {
  if (!dateString) return "Unknown";

  const date = new Date(dateString);
  if (isNaN(date.getTime())) return "Unknown";

  return date.getFullYear().toString();
}


export function getCountryName(code: string, language = "en") {
  const parser = new Intl.DisplayNames([language], { type: "region" });

  try {
    if (COUNTRY_NAMES[code.toLocaleLowerCase()]) return COUNTRY_NAMES[code.toLowerCase()];
    return parser.of(code.toUpperCase());
  } catch {
    return "Unknown";
  }
}

export function getLanguageName(code: string) {
  if (LANGUAGE_NAMES[code]) return LANGUAGE_NAMES[code];
  const parser = langs.where("1", code);
  return parser ? parser.name : "Unknown";
}


export function calculateRating(rating: number, ratingSystem: string): string {
  if (ratingSystem === "over5") {
    return (rating / 20).toFixed(1);
  } else if (ratingSystem === "over10") {
    return (rating / 10).toFixed(1);
  } else if (ratingSystem === "over100") {
    return rating.toString();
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

export function safeParse<T>(value: string | null | undefined, fallback: T): T {
  if (!value) return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
};

export function normalizeTitle(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function getMostFrequent(items: string[]): string | null {
  if (items.length === 0) return null;

  const counts = new Map<string, number>();
  let maxCount = 0;
  let mostFrequent: string | null = null;

  for (const item of items) {
    const count = (counts.get(item) ?? 0) + 1;
    counts.set(item, count);

    if (count > maxCount) {
      maxCount = count;
      mostFrequent = item;
    }
  }

  return mostFrequent;
}
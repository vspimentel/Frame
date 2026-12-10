import path from "node:path";
import { AnimeFolder } from "../../types/anime";
import { EpisodeFileIndex, ParsedEpisode } from "../../types/episodes";
import { getSubtitleLanguage } from "../metadata-service";
import { SubtitleFile } from "../../types/common";

const NOISE: RegExp[] = [
    /\[[0-9a-f]{8}\]/gi,
    /\b(?:480|576|720|1080|2160)[pi]\b/gi,
    /\b(?:4K|2K)\b/gi,
    /\b\d{3,4}x\d{3,4}\b/gi,
    /\b[hx]\.?26[45]\b/gi,
    /\b(?:8|10)[- ]?bits?\b/gi,
    /\b\d\.\d\b/g,
    /\b(?:19|20)\d{2}\b/g,
    /\bv\d\b/gi,
];

const IGNORE = /\b(?:nc(?:op|ed)|creditless|trailer|pv|preview|sample|ova\d+|extras?)\b|^\s*(?:ova|special)s?(?![a-z])/i;


const SEASON_EPISODE_PATTERNS: RegExp[] = [
    /\bS(\d{1,2})[ ._-]?E(\d{1,4})\b/i,
    /\bS(\d{1,2})(\d{2})\b/i,
    /\b(\d{1,2})x(\d{2,3})\b/i,
];

const EPISODE_ONLY_PATTERNS: RegExp[] = [
    /^\s*(\d{1,4})[.)]\s/,
    /\s-\s(\d{1,4})(?:v\d)?(?=\s|\[|\(|\.|$)/,
    /^\s*(\d{1,4})(?=[\s._)\-]|$)/,
];

export const cleanName = (file: string) =>
    NOISE.reduce((s, r) => s.replace(r, " "), file.replace(/\.[^.]+$/, ""));

function explicit(name: string): { season?: number; number: number } | null {
    for (const pattern of SEASON_EPISODE_PATTERNS) {
        const m = name.match(pattern);
        if (m) return { season: +m[1], number: +m[2] };
    }

    for (const pattern of EPISODE_ONLY_PATTERNS) {
        const m = name.match(pattern);
        if (m) return { number: +m[1] };
    }

    return null;
}

function varyingTokenIndex(tokens: number[][]): number | null {
    if (tokens.length < 3) return null;
    const minLen = Math.min(...tokens.map(t => t.length));
    let best = { idx: -1, score: 0 };
    for (let i = 0; i < minLen; i++) {
        const values = tokens.map(t => t[i]);
        const distinct = new Set(values).size / values.length;
        if (distinct < 0.9) continue;
        const ordered = values.filter((v, j) => j === 0 || v > values[j - 1]).length / values.length;
        if (distinct + ordered > best.score) best = { idx: i, score: distinct + ordered };
    }
    return best.idx >= 0 ? best.idx : null;
}

export function parseEpisodeNumbers(files: string[]): ParsedEpisode[] {
    const sorted = files
        .filter(f => !IGNORE.test(f))
        .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

    const cleaned = sorted.map(cleanName);
    const tokens = cleaned.map(c => [...c.matchAll(/\d+/g)].map(m => Number(m[0])));
    const idx = varyingTokenIndex(tokens);

    return sorted.map((file, i): ParsedEpisode => {
        const e = explicit(cleaned[i]);
        if (e) return { file, ...e };
        if (idx !== null && tokens[i][idx] !== undefined) return { file, number: tokens[i][idx] };
        return { file };
    });
}


const seasonKey = (season: number, episode: number) => `${season}:${episode}`;

const push = <K>(map: Map<K, string[]>, key: K, file: string) => {
    const list = map.get(key);
    if (list) list.push(file);
    else map.set(key, [file]);
};

export function buildEpisodeFileIndex(files: string[]): EpisodeFileIndex {
    const index: EpisodeFileIndex = {
        byNumber: new Map(),
        bySeasonNumber: new Map(),
        unmatched: [],
    };

    for (const parsed of parseEpisodeNumbers(files)) {
        if (parsed.number === undefined) {
            index.unmatched.push(parsed.file);
            continue;
        }

        if (parsed.season !== undefined) {
            push(index.bySeasonNumber, seasonKey(parsed.season, parsed.number), parsed.file);
        }

        if (parsed.season !== 0) {
            push(index.byNumber, parsed.number, parsed.file);
        }
    }

    return index;
}



export function findEpisodeFile(index: EpisodeFileIndex, episodeNumber: number, season?: number): string[] {
    if (season) return index.bySeasonNumber.get(seasonKey(season, episodeNumber)) ?? [];
    return index.byNumber.get(episodeNumber) ?? [];
}

export function findSubtitleFiles(index: EpisodeFileIndex, episodeNumber: number, folder: AnimeFolder, season?: number): SubtitleFile[] {
    if (!folder.subtitleFolder) return [];
    const results = new Set(findEpisodeFile(index, episodeNumber, season));
    const subtitleFolderPath = path.join(folder.path, folder.subtitleFolder);

    const subtitleFiles = Array.from(results).map((file, index) => {
        try {
            return { file: file, language: `${getSubtitleLanguage(subtitleFolderPath, file)}-${index + 1}` };
        } catch (error) {
            console.error(`Failed to read subtitle language for movie "${folder.name}" and subtitle file "${file}":`, error);
            return { file: file, language: `und-${index + 1}` };
        }
    });
    return subtitleFiles;
}
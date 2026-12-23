import { Game } from "#types/game";
import { Review } from "#types/history";
import { IGDBExtras, IGDBGameResult, IGDBImage, IGDBTimeToBeat } from "./igdb";

export type GameFolder = {
    path: string;
    root: string;
    name: string;
    files: string[];
    torrentFiles: string[];
};

export type GameDetails = {
    game: Game;
    myReviews: Review[];
    files: GameFile[];
    timeToBeat?: IGDBTimeToBeat;
    playtime?: number;
    ratings?: Pick<IGDBExtras, "rating" | "rating_count" | "aggregated_rating" | "aggregated_rating_count" | "total_rating" | "total_rating_count">;
    gallery?: IGDBImage[];
    similar?: IGDBGameResult[];
}

export type GameFile = {
    name: string;
    extension: string;
    isDirectory: boolean;
    path: string;
    size: number;
    type: string;
    parts?: number[];
    warning?: string;
    fileCount?: number;
    archivePath?: string;
}

export type GameArchiveResult = {
    status: string;
    message?: string;
    files?: GameFile[];
    path?: string;
    jobId?: string;
}

export type GameArchiveEvent = {
    jobId: string;
    archive: string,
    kind?: string;
} & (
        | { type: "progress"; percent: number }
        | { type: "done"; path: string }
        | { type: "error"; message: string; needsPassword: boolean }
        | { type: "cancelled" }
    );

export interface GameArchiveEntry {
    name: string;
    original: string;
    size: number;
    directory: boolean;
    encrypted: boolean;
}


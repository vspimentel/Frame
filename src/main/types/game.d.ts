import { Game } from "#types/game";
import { Review } from "#types/history";
import { IGDBGameResult, IGDBImage, IGDBTimeToBeat } from "./igdb";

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
}


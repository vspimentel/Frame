import { GameArchiveEvent, GameArchiveResult } from "../../../main/types/game";

type FinalEvent = Exclude<GameArchiveEvent, { type: "progress" }>;

const waiting = new Map<string, (event: FinalEvent) => void>();
const early = new Map<string, FinalEvent>();
let listening = false;

export const awaited = new Set<string>();

function listen(): void {
    if (listening) return;
    listening = true;
    window.electron.gameArchiveEvent((event: GameArchiveEvent) => {
        if (event.type === "progress") return;
        const resolve = waiting.get(event.jobId);
        if (!resolve) return void early.set(event.jobId, event);
        waiting.delete(event.jobId);
        resolve(event);
    });
}

async function settle(started: GameArchiveResult): Promise<GameArchiveResult> {
    if (started.status !== "started") return started;

    const jobId = started.jobId!;
    awaited.add(jobId);
    const event = early.get(jobId) ?? await new Promise<FinalEvent>((resolve) => waiting.set(jobId, resolve));
    early.delete(jobId);

    if (event.type === "done") return { status: "ok", path: event.path };
    if (event.type === "cancelled") return { status: "error", message: "Cancelled." };
    return { status: event.needsPassword ? "password" : "error", message: event.message };
}

export async function extractAndWait(gameId: number, archive: string, password?: string, innerPath?: string): Promise<GameArchiveResult> {
    listen();
    return settle(await window.electron.extractGameArchive(gameId, archive, password, innerPath));
}

export async function copyAndWait(gameId: number, source: string, destination: string): Promise<GameArchiveResult> {
    listen();
    return settle(await window.electron.startCopyGameFile(gameId, source, destination));
}

export type TrackingSession = {
    gameId: number;
    title: string;
    startedAt: number;
};

export type TrackingEvent =
    | { type: "started"; gameId: number; title: string; startedAt: number }
    | { type: "ended"; gameId: number; title: string; seconds: number; saved: boolean };

export type TrackingActive = TrackingSession & {
    source: string;
    lastSeen: number;
};

export type TrackingGame = {
    id: number;
    title: string | null;
    platform: string | null;
    trackingTitle: string | null;
    trackingTarget: string | null;
};

export type TrackingProcess = { path: string; title: string };

export type TrackingSettings = {
    ps3Address?: string;
    ps4Address?: string;
    ps2EmuPath?: string;
};

export type TrackingOptions = {
    stateFile: string;
    emit: (event: TrackingEvent) => void;
};

export type TrackingService = {
    getSessions(): TrackingSession[];
    stop(): void;
};

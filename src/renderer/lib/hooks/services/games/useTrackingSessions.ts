import { useEffect, useState } from "react";
import { TrackingSession } from "../../../../../main/types/tracking";

export function useTrackingSessions(): TrackingSession[] {
    const [sessions, setSessions] = useState<TrackingSession[]>([]);

    useEffect(() => {
        const unsubscribe = window.electron.trackingEvent((event) => {
            setSessions((current) => {
                const others = current.filter((s) => s.gameId !== event.gameId);
                return event.type === "started"
                    ? [...others, { gameId: event.gameId, title: event.title, startedAt: event.startedAt }]
                    : others;
            });
        });
        void window.electron.getTrackingSessions().then(setSessions);
        return unsubscribe;
    }, []);

    return sessions;
}

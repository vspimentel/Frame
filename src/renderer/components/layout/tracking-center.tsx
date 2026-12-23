import { useEffect } from "react";
import { TrackingEvent } from "../../../main/types/tracking";
import { showToast } from "#utils/common";
import { useQueryClient } from "@tanstack/react-query";

const TrackingCenter = () => {
    const formatPlaytime = (s: number) => {
        const h = Math.floor(s / 3600);
        const m = Math.floor((s % 3600) / 60);
        return h ? `${h}h ${m}m` : `${m}m`;
    };

    const queryClient = useQueryClient()

    useEffect(() => window.electron.trackingEvent((event: TrackingEvent) => {
        if (event.type === 'started') {
            showToast({ title: 'Game started', message: event.title, type: 'success' });
            return;
        }
        if (event.saved) {
            showToast({ title: 'Session saved', message: `${event.title} · ${formatPlaytime(event.seconds)}`, type: 'success' });
            void queryClient.invalidateQueries();
        }
    }), [showToast, queryClient]);

    return <></>
}

export default TrackingCenter;
import { useCallback, useEffect, useRef } from "react";

export function useHoldAction({ onHold, delay = 400, interval = 100 }: { onHold: () => void; delay?: number; interval?: number }) {
    const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

    const stop = useCallback(() => {
        if (timeoutRef.current) clearTimeout(timeoutRef.current);
        if (intervalRef.current) clearInterval(intervalRef.current);
    }, []);

    const start = useCallback(
        (e: React.PointerEvent) => {
            if (e.button !== 0) return;

            onHold();

            timeoutRef.current = setTimeout(() => {
                intervalRef.current = setInterval(() => {
                    onHold();
                }, interval);
            }, delay);
        },
        [onHold, delay, interval]
    );

    useEffect(() => stop, [stop]);

    return {
        onPointerDown: start,
        onPointerUp: stop,
        onPointerLeave: stop,
        onPointerCancel: stop,
    };
}
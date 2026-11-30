import { useEffect, useRef } from "react";

export const useScrollToTop = (scrollRef: React.RefObject<HTMLDivElement | null>, storageKey?: string) => {
    const scrollAnimationRef = useRef<number | null>(null);

    useEffect(() => {
        return () => {
            if (scrollAnimationRef.current !== null) cancelAnimationFrame(scrollAnimationRef.current);
        };
    }, []);

    const handleScrollToTop = () => {
        const list = scrollRef.current;
        if (!list) return;

        if (scrollAnimationRef.current !== null) {
            cancelAnimationFrame(scrollAnimationRef.current);
        }

        const startPosition = list.scrollTop;
        const duration = Math.min(1800, Math.max(900, startPosition * 0.8));
        const startTime = performance.now();

        const animateScroll = (currentTime: number) => {
            const progress = Math.min((currentTime - startTime) / duration, 1);
            const easedProgress = 1 - Math.pow(1 - progress, 3);
            list.scrollTop = startPosition * (1 - easedProgress);

            if (progress < 1) {
                scrollAnimationRef.current = requestAnimationFrame(animateScroll);
            } else {
                scrollAnimationRef.current = null;
                list.scrollTop = 0;
                if (storageKey) sessionStorage.setItem(storageKey, "0");
            }
        };

        scrollAnimationRef.current = requestAnimationFrame(animateScroll);
    };

    return { handleScrollToTop };
};

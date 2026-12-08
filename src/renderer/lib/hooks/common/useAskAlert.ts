import { useState } from "react";

type ContinueAlertProps = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onAction: () => void;
    onSecondaryAction: () => void;
};

export function useAskAlert(answer: string, secondaryAnswer?: string) {
    const [open, setOpen] = useState(false);
    const [resolveChoice, setResolveChoice] = useState<((choice: string) => void) | null>(null);

    function ask(): Promise<string> {
        setOpen(true);

        return new Promise((resolve) => {
            setResolveChoice(() => resolve);
        });
    }

    function finish(choice: string) {
        resolveChoice?.(choice);
        setResolveChoice(null);
        setOpen(false);
    }

    const alertProps: ContinueAlertProps = {
        open,
        onOpenChange: (nextOpen) => { if (!nextOpen) finish("cancel"); },
        onAction: () => finish(answer),
        onSecondaryAction: () => finish(secondaryAnswer || "cancel"),
    };

    return { ask, alertProps };
}
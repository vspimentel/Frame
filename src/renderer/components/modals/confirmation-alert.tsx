import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "#components/ui/alert-dialog";

type AlertAction = {
    label: string;
    onSelect: () => void;
};

type ConfirmationAlertProps = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    title: string;
    description: string;
    actionLabel: string;
    onAction: () => void;
    destructive?: boolean;
    cancelLabel?: string;
    secondaryAction?: AlertAction;
};

export default function ConfirmationAlert({
    open,
    onOpenChange,
    title,
    description,
    actionLabel,
    onAction,
    destructive = false,
    cancelLabel = "Cancel",
    secondaryAction,
}: ConfirmationAlertProps) {
    const close = () => onOpenChange(false);

    return (
        <AlertDialog open={open} onOpenChange={onOpenChange}>
            <AlertDialogContent className="border border-white/10 bg-zinc-950 text-white">
                <AlertDialogHeader>
                    <AlertDialogTitle>{title}</AlertDialogTitle>
                    <AlertDialogDescription className="text-white/45">
                        {description}
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                    {secondaryAction ? (
                        <AlertDialogAction
                            type="button"
                            variant="ghost"
                            className="border border-white/10 bg-white/5 text-white/65 hover:bg-white/10 hover:text-white"
                            onClick={() => { secondaryAction.onSelect(); close(); }}
                        >
                            {secondaryAction.label}
                        </AlertDialogAction>
                    ) : (
                        <AlertDialogCancel
                            variant="ghost"
                            className="border border-white/10 bg-white/5 text-white/65 hover:bg-white/10 hover:text-white"
                        >
                            {cancelLabel}
                        </AlertDialogCancel>
                    )}
                    <AlertDialogAction
                        type="button"
                        className={destructive
                            ? "bg-rose-500/90 text-white hover:bg-rose-500"
                            : "border border-white/10 bg-white/5 text-white/65 hover:bg-white/10 hover:text-white"}
                        onClick={() => { onAction(); close(); }}
                    >
                        {actionLabel}
                    </AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}

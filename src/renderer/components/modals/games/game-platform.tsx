import { useState } from "react";
import { RadioGroup, RadioGroupItem } from "#components/ui/radio-group";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "#components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "#components/ui/dialog";
import { Field, FieldContent, FieldDescription, FieldLabel, FieldTitle } from "#components/ui/field";
import { Game } from "#types/game";
import { showToast } from "#utils/common";
import { useChangeGameData } from "#hooks/actions/games/useChangeGameData";
export const GAME_PLATFORMS = ["PC", "PS1", "PS2", "PS3", "PS4"] as const;

export function GamePlatformModal({ game, open, onOpenChange, onClose }: { game: Game; open: boolean; onOpenChange: (open: boolean) => void; onClose: () => void }) {
    const [platform, setPlatform] = useState(game.platform?.toUpperCase() || "PC");

    const changeGameData = useChangeGameData();

    const handleChangeGameData = async () => {
        if (!platform.trim()) return;
        try {
            const result = await changeGameData.mutateAsync({ gameId: game.id, values: { platform } });

            showToast({
                title: "Action successful",
                message: result.message,
                type: "success",
            });

            onClose();
        } catch (error) {
            showToast({
                title: "Action failed",
                message: error instanceof Error ? error.message : "An unexpected error occurred",
                type: "error",
            });
        }
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="w-[min(92vw,420px)] max-w-none gap-0 rounded-2xl border border-white/10 bg-zinc-950 p-0 text-white sm:max-w-none">
                <DialogHeader className="border-b border-white/10 px-5 pb-4 pt-5 pr-12">
                    <DialogTitle className="text-lg font-light">Change platform</DialogTitle>
                    <DialogDescription className="text-xs text-white/50">Choose the platform for {game.title || game.folder}.</DialogDescription>
                </DialogHeader>
                <RadioGroup value={platform} onValueChange={setPlatform} aria-label="Platform" className="gap-2 p-5">
                    {GAME_PLATFORMS.map((item) =>
                        <FieldLabel key={item} htmlFor={`platform-${item}`} className="has-[>[data-slot=field]]:h-auto has-[>[data-slot=field]]:min-h-12 has-[>[data-slot=field]]:gap-3 has-[>[data-slot=field]]:py-2">
                            <Field orientation="horizontal">
                                <FieldContent>
                                    <FieldTitle>
                                        {item}
                                    </FieldTitle>
                                    <FieldDescription className="text-[11px] text-white/40">
                                        {item === "PC" ? "Windows / PC" : `PlayStation ${item.slice(2)}`}
                                    </FieldDescription>
                                </FieldContent>
                                <RadioGroupItem value={item} id={`platform-${item}`} className="border-white/25 data-checked:border-cyan-100 data-checked:bg-cyan-100" />
                            </Field>
                        </FieldLabel>)}
                </RadioGroup>
                <DialogFooter className="flex items-center justify-end gap-4 border-t border-white/10 px-6 py-3">
                    <Button
                        variant="ghost" size="xs"
                        onClick={handleChangeGameData}
                        disabled={changeGameData.isPending || !platform.trim()}
                        className="rounded-lg border border-white/10 text-white/50 hover:border-white/20 hover:bg-white/10 hover:text-white"
                    >
                        Save
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}


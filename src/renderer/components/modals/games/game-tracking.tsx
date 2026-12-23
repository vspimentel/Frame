import { Button } from "#components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "#components/ui/dialog";
import { Field, FieldLabel } from "#components/ui/field";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "#components/ui/input-group";
import { useChangeGameData } from "#hooks/actions/games/useChangeGameData";
import { Game } from "#types/game";
import { showToast } from "#utils/common";
import { Box, Disc, Gamepad2, Tag } from "lucide-react";
import { ChangeEvent, useRef, useState } from "react";

export function GameTrackingModal({ game, open, onOpenChange, onClose }: { game: Game; open: boolean; onOpenChange: (open: boolean) => void; onClose: () => void }) {
    const [title, setTitle] = useState(game.trackingTitle || "");
    const [target, setTarget] = useState(game.trackingTarget || "");

    const changeGameData = useChangeGameData();

    const handleChangeGameData = async () => {
        if (!title.trim() || !target.trim()) return;
        try {
            const result = await changeGameData.mutateAsync({ gameId: game.id, values: { trackingTitle: title, trackingTarget: target } });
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

    const fileSelectorRef = useRef<HTMLInputElement>(null);

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="w-[min(92vw,460px)] max-w-none gap-0 rounded-2xl border border-white/10 bg-zinc-950 p-0 text-white sm:max-w-none">
                <DialogHeader className="border-b border-white/10 px-5 pb-4 pt-5 pr-12">
                    <DialogTitle className="text-lg font-light">Game setup</DialogTitle>
                    <DialogDescription className="text-xs text-white/50">
                        Set the {game.platform} game information used for tracking.
                    </DialogDescription>
                </DialogHeader>
                <div className="space-y-4 p-5">
                    <Field>
                        <FieldLabel>
                            Game title
                        </FieldLabel>
                        <InputGroup className="h-9 rounded-xl border-white/10 bg-white/4 shadow-none focus-within:border-cyan-100/25 focus-within:ring-0">
                            <InputGroupAddon align="inline-start" className="text-white/35 pl-3 pr-1">
                                <Tag size={14} />
                            </InputGroupAddon>
                            <InputGroupInput
                                placeholder="Game title"
                                className="min-w-0 md:text-xs text-white/75 placeholder:text-white/35"
                                value={title}
                                onChange={(e) => setTitle(e.target.value)}
                            />
                        </InputGroup>
                    </Field>
                    {game.platform === "PC" && (
                        <Field>
                            <FieldLabel>
                                Game executable path
                            </FieldLabel>
                            <InputGroup className="h-9 rounded-xl border-white/10 bg-white/4 shadow-none focus-within:border-cyan-100/25 focus-within:ring-0">
                                <InputGroupAddon align="inline-start" className="text-white/35 pl-3 pr-1">
                                    <Box size={14} />
                                </InputGroupAddon>
                                <InputGroupInput
                                    placeholder="Game executable path"
                                    className="min-w-0 md:text-xs text-white/75 placeholder:text-white/35"
                                    value={target}
                                    onChange={(e) => setTarget(e.target.value)}
                                />
                                <InputGroupAddon align="inline-end">
                                    <input
                                        type="file"
                                        accept=".exe,.app,.sh,.bin"
                                        ref={fileSelectorRef}
                                        className="hidden"
                                        onChange={async (event: ChangeEvent<HTMLInputElement>) => {
                                            const file = event.target.files?.[0];
                                            if (file) {
                                                setTarget(await window.electron.getFilePath(file));
                                            }
                                        }}
                                    />
                                    <InputGroupButton
                                        variant="ghost" size="xs"
                                        onClick={() => fileSelectorRef.current?.click()}
                                        className="cursor-pointer mr-0.5 h-7 rounded-lg px-2 text-[11px] text-white/50 hover:bg-white/10 hover:text-white"
                                    >
                                        Browse
                                    </InputGroupButton>
                                </InputGroupAddon>
                            </InputGroup>
                        </Field>
                    )}
                    {(game.platform === "PS3" || game.platform === "PS4") && (
                        <Field>
                            <FieldLabel>
                                Game code
                            </FieldLabel>
                            <InputGroup className="h-9 rounded-xl border-white/10 bg-white/4 shadow-none focus-within:border-cyan-100/25 focus-within:ring-0">
                                <InputGroupAddon align="inline-start" className="text-white/35 pl-3 pr-1">
                                    <Gamepad2 size={14} />
                                </InputGroupAddon>
                                <InputGroupInput
                                    placeholder="Game code (e.g., CUSA12345)"
                                    className="min-w-0 md:text-xs text-white/75 placeholder:text-white/35"
                                    value={target}
                                    onChange={(e) => setTarget(e.target.value)}
                                />
                            </InputGroup>
                        </Field>
                    )}
                    {(game.platform === "PS1" || game.platform === "PS2") && (
                        <Field>
                            <FieldLabel>
                                ISO/ROM path
                            </FieldLabel>
                            <InputGroup className="h-9 rounded-xl border-white/10 bg-white/4 shadow-none focus-within:border-cyan-100/25 focus-within:ring-0">
                                <InputGroupAddon align="inline-start" className="text-white/35 pl-3 pr-1">
                                    <Disc size={14} />
                                </InputGroupAddon>
                                <InputGroupInput
                                    placeholder="ISO/ROM path"
                                    className="min-w-0 md:text-xs text-white/75 placeholder:text-white/35"
                                    value={target}
                                    onChange={(e) => setTarget(e.target.value)}
                                />
                                <InputGroupAddon align="inline-end">
                                    <input
                                        type="file"
                                        accept=".iso,.bin,.cue,.img,.zip,.7z"
                                        ref={fileSelectorRef}
                                        className="hidden"
                                        onChange={async (event: ChangeEvent<HTMLInputElement>) => {
                                            const file = event.target.files?.[0];
                                            if (file) {
                                                setTarget(await window.electron.getFilePath(file));
                                            }
                                        }}
                                    />
                                    <InputGroupButton
                                        variant="ghost" size="xs"
                                        onClick={() => fileSelectorRef.current?.click()}
                                        className="cursor-pointer mr-0.5 h-7 rounded-lg px-2 text-[11px] text-white/50 hover:bg-white/10 hover:text-white"
                                    >
                                        Browse
                                    </InputGroupButton>
                                </InputGroupAddon>
                            </InputGroup>
                        </Field>
                    )}
                </div>
                <DialogFooter className="flex items-center justify-end gap-4 border-t border-white/10 px-6 py-3">
                    <Button
                        variant="ghost" size="xs"
                        onClick={handleChangeGameData}
                        disabled={changeGameData.isPending || !title.trim() || !target.trim()}
                        className="rounded-lg border border-white/10 text-white/50 hover:border-white/20 hover:bg-white/10 hover:text-white"
                    >
                        Select
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

import { Crosshair, Download, File, FileStack, FolderOpen, HardDrive, Search } from "lucide-react";
import { GameFile } from "../../../main/types/game";
import prettyBytes from "pretty-bytes";
import { Button } from "#components/ui/button";
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuTrigger } from "#components/ui/context-menu";
import { actionIcons, actionLabels, fileIcons, fileLabels, getGameFileKind } from "#utils/game-file";


const GameFileCard = ({ file, isTarget, onOpen, onTarget, onBrowse, onReveal, onExtract }: {
    file: GameFile;
    isTarget: boolean;
    onOpen: (file: GameFile) => void;
    onTarget: (file: GameFile) => void;
    onBrowse: (file: GameFile) => void;
    onReveal: (file: GameFile) => void;
    onExtract: (file: GameFile) => void;
}) => {
    const kind = getGameFileKind(file);

    const Icon = fileIcons[kind] || File;
    const ActionIcon = file.isDirectory ? FolderOpen : file.archivePath ? Download : actionIcons[kind] || FolderOpen;
    const label = fileLabels[kind] || "File";
    const action = file.isDirectory ? "Enter" : file.archivePath ? "Extract" : actionLabels[kind] || "Open";

    return (
        <ContextMenu>
            <ContextMenuTrigger className="block">
                <article className={`flex min-w-0 items-start gap-3 rounded-xl border p-3 md:items-center ${isTarget ? "border-cyan-100/30 bg-cyan-100/5" : "border-white/8 bg-white/3"}`}>
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-cyan-100/10 bg-cyan-100/5 text-cyan-100/65">
                        <Icon size={18} />
                    </span>
                    <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                            <span className="truncate text-sm font-medium text-white/85" title={file.name}>
                                {file.name}
                            </span>
                            <span className="rounded-md border border-white/10 bg-white/5 px-1.5 py-0.5 text-[10px] text-white/55">
                                {label}
                            </span>
                            {isTarget && <Crosshair size={13} className="text-cyan-100/80" />}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-white/40">
                            <span className="inline-flex min-w-0 items-center gap-1">
                                {file.isDirectory ? <FileStack size={12} /> : <HardDrive size={12} />}
                                {file.isDirectory ? file.fileCount === undefined ? "File count unavailable" : `${file.fileCount} files` : prettyBytes(file.size)}
                            </span>
                            {file.parts && (
                                <span className="inline-flex items-center gap-1">
                                    <FileStack size={12} /> {file.parts.length} parts
                                </span>
                            )}
                        </div>
                    </div>
                    <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="gap-1.5 rounded-lg border border-white/10 bg-white/5 text-xs text-white/70 hover:bg-white/10 hover:text-white"
                        onClick={() => file.isDirectory && file.archivePath ? onBrowse(file) : onOpen(file)}
                    >
                        <ActionIcon size={14} /> {action}
                    </Button>
                </article>
            </ContextMenuTrigger>
            <ContextMenuContent className="rounded-xl border-white/10 bg-zinc-950 p-1 text-white">
                <ContextMenuItem onClick={() => onReveal(file)}>
                    <Search size={14} /> {file.archivePath ? "Show archive in file manager" : "Show in file manager"}
                </ContextMenuItem>
                {(file.archivePath || kind === "archive") && (
                    <ContextMenuItem onClick={() => onExtract(file)}>
                        <Download size={14} /> {file.archivePath ? "Extract entry" : "Extract archive"}
                    </ContextMenuItem>
                )}
                <ContextMenuItem onClick={() => onTarget(file)}>
                    <Crosshair size={14} /> {isTarget ? "Target selected" : "Mark as target"}
                </ContextMenuItem>
            </ContextMenuContent>
        </ContextMenu>
    )
}

export default GameFileCard;

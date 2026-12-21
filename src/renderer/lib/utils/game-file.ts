import { Box, BoxIcon, Copy, Disc3, File, FileArchive, FolderOpen, LucideIcon, Monitor, Play, Usb } from "lucide-react";
import type { GameFile } from "../../../main/types/game";

export function getGameFileKind(file: GameFile): string {
    if (file.isDirectory) return "directory";
    const name = file.name.toLowerCase();
    if (/\.(zip|rar)$/.test(name)) return "archive";
    if (/\.(iso|chd|cue)$/.test(name)) return "disc";
    if (/\.(exe|msi|app|elf|self)$/.test(name)) return "executable";
    if (/\.(pkg)$/.test(name)) return "package";
    return "file";
}

export const fileLabels: Record<string, string> = {
    archive: "Archive",
    disc: "Disc image",
    executable: "Executable",
    directory: "Directory",
    file: "File",
    package: "Package"

}
export const fileIcons: Record<string, LucideIcon> = {
    archive: FileArchive,
    disc: Disc3,
    executable: Monitor,
    directory: FolderOpen,
    file: File,
    package: BoxIcon
};

export const actionIcons: Record<string, LucideIcon> = {
    archive: FolderOpen,
    disc: Disc3,
    executable: Play,
    directory: FolderOpen,
    package: BoxIcon,
    file: File
}

export const actionLabels: Record<string, string> = {
    archive: "Open",
    disc: "Mount",
    executable: "Run",
    directory: "Open",
    file: "Open",
    package: "Open"
}

export function getActions(platform: string, targetKind: string | null): [LucideIcon, string][] {
    if (targetKind === "executable") {
        if (platform === "pc") return [[Play, "Run executable"], [FolderOpen, "Open location"]];
    }

    if (targetKind === "disc") {
        if (platform === "pc") return [[Disc3, "Mount disc image"], [FolderOpen, "Open location"]];
        if (platform === "ps1" || platform === "ps2") return [[Disc3, "Copy to emulator folder"], [FolderOpen, "Open location"]];
    }

    if (targetKind === "package") {
        if (platform === "ps3" || platform === "ps4") return [[Usb, "Copy to USB"], [FolderOpen, "Open location"]];
    }

    if (targetKind === "directory") {
        if (platform === "pc") return [[Copy, "Copy to Program Files"], [FolderOpen, "Open folder"]];
    }

    if (targetKind === "archive") {
        return [[FileArchive, "Extract archive"], [FolderOpen, "Open folder"]];
    }

    return targetKind ? [[FolderOpen, "Open location"]] : [];
}

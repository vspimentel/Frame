import path from "node:path";
import fs from "fs";
import { getConfig } from "../services/config-service";
import { ResultResponse, UsbDrive } from "../types/common";
import { app, BrowserWindow, dialog, shell, webUtils } from "electron";
import { VIDEO_EXTENSIONS } from "../utils/constants";
import { execFile } from "node:child_process";

const knownRoots: Record<string, string> = {
    "appData": path.join(app.getPath("userData")),
    "appCache": path.join(app.getPath("userData"), "Cache"),
}
export async function openLocalFile(library: string, folder: string, file: string, root?: string): Promise<ResultResponse> {
    const MOVIES_FOLDER = getConfig().moviesFolder;
    const TV_SHOWS_FOLDER = getConfig().tvShowsFolder;
    const ANIME_FOLDER = getConfig().animeFolder;
    const GAMES_FOLDER = getConfig().gamesFolder;

    let libraryFolder: string;

    if (library === "movies") libraryFolder = MOVIES_FOLDER;
    else if (library === "tv") libraryFolder = TV_SHOWS_FOLDER;
    else if (library === "anime") libraryFolder = ANIME_FOLDER;
    else if (library === "games") libraryFolder = GAMES_FOLDER;
    else return { success: false, message: "Invalid library type" };

    console.log(libraryFolder, folder, file);

    let filePath = path.resolve((root || libraryFolder), folder, file);
    if (root && knownRoots[root]) filePath = path.resolve(knownRoots[root], folder, file);

    const error = await shell.openPath(filePath);

    if (error) return { success: false, message: `Failed to open local file: ${error}` };
    return { success: true };
}
export async function openExternalLink(url: string): Promise<ResultResponse> {
    try {
        const { shell } = await import("electron");
        await shell.openExternal(url);
        return { success: true };
    } catch (error) {
        return { success: false, message: "Failed to open link" };
    }
}

export async function openFolder(library: string, folder: string, root?: string): Promise<ResultResponse> {
    const MOVIES_FOLDER = getConfig().moviesFolder;
    const TV_SHOWS_FOLDER = getConfig().tvShowsFolder;
    const ANIME_FOLDER = getConfig().animeFolder;
    const GAMES_FOLDER = getConfig().gamesFolder;

    let libraryFolder: string;

    if (library === "movies") libraryFolder = MOVIES_FOLDER;
    else if (library === "tv") libraryFolder = TV_SHOWS_FOLDER;
    else if (library === "anime") libraryFolder = ANIME_FOLDER;
    else if (library === "games") libraryFolder = GAMES_FOLDER;
    else return { success: false, message: "Invalid library type" };

    const target = path.resolve((root || libraryFolder), folder);

    const error = await shell.openPath(target);

    if (error) return { success: false, message: `Failed to open folder: ${error}` };

    return { success: true };
}

export async function getFilePath(file: File): Promise<string> {
    const path = webUtils.getPathForFile(file);
    return path;
}

export const validators: Record<string, (folder: string) => boolean> = {
    "movie": (folder: string) => {
        const videoFiles = fs.readdirSync(folder).filter((file) => {
            const ext = path.extname(file).toLowerCase();
            return VIDEO_EXTENSIONS.includes(ext);
        });

        if (videoFiles.length === 0) return false;
        return true;
    },
    "anime": (folder: string) => {
        const videoFiles = fs.readdirSync(folder).filter((file) => {
            const ext = path.extname(file).toLowerCase();
            return VIDEO_EXTENSIONS.includes(ext);
        });
        if (videoFiles.length === 0) return false;
        return true;
    },
    "tv": (folder: string) => {
        const videoFiles = fs.readdirSync(folder).filter((file) => {
            const ext = path.extname(file).toLowerCase();
            return VIDEO_EXTENSIONS.includes(ext);
        });
        if (videoFiles.length === 0) return false;
        return true;
    },
    "game": (folder: string) => {
        const files = fs.readdirSync(folder)
        if (files.length === 0) return false;
        return true
    }
}

export async function selectDirectory(parent: BrowserWindow, validateFor?: string): Promise<string> {
    const result = await dialog.showOpenDialog(parent, {
        properties: ["openDirectory"]
    });

    let validated = true;
    if (validateFor) validated = validators[validateFor](result.filePaths[0]);

    return result.canceled || !validated ? "" : result.filePaths[0];
}

const SCRIPT = `
[Console]::OutputEncoding = [Text.Encoding]::UTF8
$usb = @(Get-Disk | Where-Object BusType -eq 'USB' | Get-Partition | Get-Volume)
$removable = @(Get-Volume | Where-Object DriveType -eq 'Removable')
$drives = @($usb + $removable) | Where-Object { $_.DriveLetter } | Sort-Object DriveLetter -Unique |
    ForEach-Object {
        [pscustomobject]@{
            path = "$($_.DriveLetter):\\"
            label = [string]$_.FileSystemLabel
            size = [int64]$_.Size
            fileSystem = [string]$_.FileSystem
        }
    }
ConvertTo-Json -InputObject @($drives) -Compress`;

export function listUsbDrives(): Promise<UsbDrive[]> {
    if (process.platform !== "win32") return Promise.resolve([]);

    return new Promise((resolve, reject) => {
        execFile(
            "powershell.exe",
            ["-NoProfile", "-NonInteractive", "-Command", SCRIPT],
            { windowsHide: true, timeout: 15000, maxBuffer: 1024 * 1024 },
            (error, stdout) => {
                if (error) return reject(error);
                try {
                    const parsed = JSON.parse(stdout.trim() || "[]");
                    resolve(Array.isArray(parsed) ? parsed : [parsed]);
                } catch {
                    reject(new Error("Could not read the list of USB drives."));
                }
            }
        );
    });
}
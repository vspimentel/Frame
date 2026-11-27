import path from "node:path";
import fs from "fs";
import { getConfig } from "../services/config-service";
import { ResultResponse } from "../types/common";
import { BrowserWindow, dialog, shell, webUtils } from "electron";
import { VIDEO_EXTENSIONS } from "../utils/constants";

const config = getConfig();

const MOVIES_FOLDER = config.moviesFolder;

/**
 * Opens a local file for a specific movie.
 * @param {string} folder - The name of the movie folder.
 * @param {string} file - The name of the file to open.
 * @returns {Promise<ResultResponse>} A promise that resolves to a ResultResponse indicating success or failure of the operation.
 */
export async function openLocalFile(library: string, folder: string, file: string, root?: string): Promise<ResultResponse> {
    let libraryFolder: string;

    if (library === "movies") {
        libraryFolder = MOVIES_FOLDER;
    } else {
        return { success: false, message: "Invalid library type" };
    }

    const filePath = path.resolve((root || libraryFolder), folder, file);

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

/**
 * Opens the folder for a specific movie.
 * @async
 * @param folder {string} The name of the movie folder to open.
 * @returns {Promise<ResultResponse>} A promise that resolves to a ResultResponse indicating success or failure of the operation.
 */
export async function openFolder(library: string, folder: string, root?: string): Promise<ResultResponse> {
    let libraryFolder: string;

    if (library === "movies") {
        libraryFolder = MOVIES_FOLDER;
    } else {
        return { success: false, message: "Invalid library type" };
    }

    const target = path.resolve((root || libraryFolder), folder);

    const error = await shell.openPath(target);

    if (error) return { success: false, message: `Failed to open folder: ${error}` };

    return { success: true };
}

export async function getFilePath(file: File): Promise<string> {
    const path = webUtils.getPathForFile(file);
    return path;
}

const validators: Record<string, (folder: string) => boolean> = {
    "movie": (folder: string) => {
        const videoFiles = fs.readdirSync(folder).filter((file) => {
            const ext = path.extname(file).toLowerCase();
            return VIDEO_EXTENSIONS.includes(ext);
        });

        if (videoFiles.length === 0 || videoFiles.length > 1) {
            return false;
        }
        return true;
    }
}

export async function selectDirectory(parent: BrowserWindow, validateFor?: string): Promise<string> {
    const result = await dialog.showOpenDialog(parent, {
        properties: ["openDirectory"]
    });

    let validated = true;
    if (validateFor) {
        validated = validators[validateFor](result.filePaths[0]);
    }

    return result.canceled || !validated ? "" : result.filePaths[0];
}
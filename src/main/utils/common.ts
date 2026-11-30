import { app, BrowserWindow } from "electron";
import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import net from "node:net";
import { PARTITION } from "../services/movies/letterboxd-service";

/**
 * Checks if the application is running in development mode.
 * @returns {boolean} True if the application is in development mode, false otherwise.
 */
export function isDev(): boolean {
  return process.env.NODE_ENV === "development";
}

/**
 * Creates a directory if it does not exist.
 * @async
 * @param {string} directory The directory path to ensure exists.
 * @returns {Promise<void>}
 */
export async function ensureDirectory(directory: string): Promise<void> {
  await fs.mkdir(directory, { recursive: true });
}

/**
 * Creates a SHA-256 hash of the given value.
 * @param {string} value The value to hash.
 * @returns {string} The SHA-256 hash of the given value.
 */
export function hash(value: string): string {
  return crypto
    .createHash("sha256")
    .update(value)
    .digest("hex");
}
/**
 * Converts an absolute file path to a cache URL that can be used in the application.
 * @param {string} absolutePath The absolute file path to convert.
 * @returns {string} The cache URL corresponding to the given absolute file path.
 */
export function pathToCacheURL(absolutePath: string): string {
  const cacheDir = path.join(app.getPath("userData"), "Cache");
  const relative = path.relative(cacheDir, absolutePath).split(path.sep);
  return `cache://local/${relative.map(encodeURIComponent).join("/")}`;
}

export function hiddenWindow(): BrowserWindow {
  return new BrowserWindow({
    show: false,
    webPreferences: {
      partition: PARTITION,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });
}

export function normalizeTitle(value: string): string {
  return (value ?? "")
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^\p{L}\p{N}'’!?-]+/gu, " ")
    .trim();
}

export function getFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.listen(0, "localhost", () => {
      const { port } = server.address() as net.AddressInfo;
      server.close(() => resolve(port));
    })
    server.on("error", (err) => {
      reject(err);
    })
  })
}


export const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
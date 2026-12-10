import { app } from "electron";
import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { imageSize } from 'image-size'
import net from "node:net";
import { getImageCache, writeImageCache } from "../services/cache-service";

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

export function normalizeTitle(value: string): string {
  return (value ?? "")
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^\p{L}\p{N}'`!☆?-]+/gu, " ")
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

export async function getImage(imageUrl: string, cacheDir: string): Promise<string> {
  let image = await getImageCache(cacheDir, imageUrl);

  if (!image) {
    const response = await fetch(imageUrl);

    if (!response.ok) {
      throw new Error(`Image request failed for ${imageUrl} (${response.status} ${response.statusText})`);
    }

    const imageData = await response.arrayBuffer();

    try {
      image = await writeImageCache(cacheDir, imageUrl, imageData);
    } catch (error) {
      console.warn(`Failed to cache image ${imageUrl}:`, error);
    }
  }

  return image ? pathToCacheURL(image) : imageUrl;
}

export async function getImageDimensions(imageUrl: string): Promise<{ width: number; height: number } | undefined> {

  let buffer: Buffer | null = null;

  const response = await fetch(imageUrl);

  if (!response.ok) {
    throw new Error(`Image request failed for ${imageUrl} (${response.status} ${response.statusText})`);
  }

  const imageData = await response.arrayBuffer();
  buffer = Buffer.from(imageData);

  let width: number | undefined;
  let height: number | undefined;

  if (buffer) {
    try {
      const dimensions = imageSize(buffer);
      width = dimensions.width;
      height = dimensions.height;
    } catch (error) {
      console.warn(`Dimensions for ${imageUrl} could not be read:`, error);
    }
  }

  if (width && height) return { width, height };
  else return undefined;

}

export function wait(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export type RequestQueueOptions = {
  intervalMs?: number;
  maxRetries?: number;
  onFailure?: (error: unknown, delay: number, attempt: number, maxRetries: number) => void;
  onLimitReached?: (response: Response, delay: number, attempt: number, maxRetries: number) => void;
  onError?: (response: Response, body: unknown) => Promise<Error>;
};

function retryDelay(response: Response | undefined, attempt: number): number {
  const retryAfter = response?.headers.get("retry-after");
  if (retryAfter) {
    const seconds = Number(retryAfter);
    if (Number.isFinite(seconds)) return Math.max(0, seconds * 1_000);

    const retryAt = Date.parse(retryAfter);
    if (Number.isFinite(retryAt)) return Math.max(0, retryAt - Date.now());
  }

  return Math.min(1000 * 2 ** attempt, 30_000);
}

export function createRequestQueue(options: RequestQueueOptions = {}) {

  const { intervalMs = 1000, maxRetries = 5, onFailure, onLimitReached, onError } = options;

  let queue: Promise<void> = Promise.resolve();
  let nextRequestAt = 0;

  return function enqueueRequest<T>(callback: () => Promise<Response>): Promise<T> {
    const request = queue.then(async (): Promise<T> => {
      for (let attempt = 0; ; attempt++) {
        const pause = Math.max(0, nextRequestAt - Date.now());
        if (pause) await wait(pause);
        nextRequestAt = Date.now() + intervalMs;

        let response: Response | undefined;
        let body: unknown;

        try {
          response = await callback();
          body = await response.json();
        } catch (error) {
          if (response && !response.ok && response.status < 500 && response.status !== 429) throw error;
          if (attempt >= maxRetries) throw error;

          const delay = retryDelay(response, attempt);
          onFailure?.(error, delay, attempt, maxRetries);
          nextRequestAt = Math.max(nextRequestAt, Date.now() + delay);
          continue;
        }

        const rateLimited = response.status === 429;
        if ((rateLimited || response.status >= 500) && attempt < maxRetries) {
          const delay = retryDelay(response, attempt);
          onLimitReached?.(response, delay, attempt, maxRetries);
          nextRequestAt = Math.max(nextRequestAt, Date.now() + delay);
          continue;
        }

        const errors = (body as { errors?: unknown[] } | null | undefined)?.errors;
        if (!response.ok || body === null || body === undefined || (Array.isArray(errors) && errors.length > 0)) {
          throw onError
            ? await onError(response, body)
            : new Error(`Request failed (${response.status} ${response.statusText})`);
        }

        return body as T;
      }
    });

    queue = request.then(() => undefined, () => undefined);
    return request;
  };
}

const PLACEHOLDERS = new Set(["", "{}", "[]", "null", "unknown"]);

export function mostFrequent(items: string[]): string | null {
  if (items.length === 0) return null;

  const valid = items.filter((i): i is string => !!i && !PLACEHOLDERS.has(i.trim().toLowerCase()));

  const counts = new Map<string, number>();
  let maxCount = 0;
  let mostFrequent: string | null = null;

  for (const item of valid) {
    const count = (counts.get(item) ?? 0) + 1;
    counts.set(item, count);

    if (count > maxCount) {
      maxCount = count;
      mostFrequent = item;
    }
  }

  return mostFrequent;
}

export function safeParse<T>(value: string | null | undefined, fallback: T): T {
  if (!value) return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
};

export function unpackedPath(p: string): string {
  return p.replace("app.asar", "app.asar.unpacked");
}

export function toISO(value?: string): string | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

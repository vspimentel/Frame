import fs from "node:fs/promises";
import path from "node:path";
import { app } from "electron";
import { ensureDirectory, hash } from "../utils/common";

const CACHE_TTL = 7 * 24 * 60 * 60 * 1000;

export function cacheRoot(): string {
  return path.join(app.getPath("userData"), "Cache");
}

export async function getJsonCache<T>(dir: string, key: string): Promise<T | undefined> {
  const filePath = path.join(cacheRoot(), "data", dir, `${hash(key)}.json`);

  try {
    const stats = await fs.stat(filePath);

    if (Date.now() - stats.mtimeMs > CACHE_TTL) {
      await fs.unlink(filePath);
      return undefined;
    }

    const contents = await fs.readFile(filePath, "utf8");
    return JSON.parse(contents) as T;
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "ENOENT") {
      return undefined;
    }
    throw error;
  }
}

export async function writeJsonCache<T>(dir: string, key: string, value: T): Promise<void> {
  const directory = path.join(cacheRoot(), "data", dir);
  const filePath = path.join(directory, `${hash(key)}.json`);

  await ensureDirectory(directory);
  await fs.writeFile(filePath, JSON.stringify(value), "utf8");
}

export async function getImageCache(dir: string, url: string): Promise<string | undefined> {
  const directory = path.join(cacheRoot(), "images", dir);
  const filePath = path.join(directory, `${hash(url)}.webp`);

  try {
    const stats = await fs.stat(filePath);

    if (Date.now() - stats.mtimeMs > CACHE_TTL) {
      await fs.unlink(filePath);
      return undefined;
    }

    return filePath;
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "ENOENT") return undefined;
    throw error;
  }
}

export async function writeImageCache(dir: string, url: string, bytes: ArrayBuffer): Promise<string> {
  const directory = path.join(cacheRoot(), "images", dir);
  const filePath = path.join(directory, `${hash(url)}.webp`);

  await ensureDirectory(directory);
  await fs.writeFile(filePath, Buffer.from(bytes));

  return filePath;
}

export async function getFileCache(dir: string, filename: string): Promise<string | undefined> {
  const directory = path.join(cacheRoot(), "files", dir);
  const filePath = path.join(directory, filename);

  try {
    const stats = await fs.stat(filePath);

    if (Date.now() - stats.mtimeMs > CACHE_TTL) {
      await fs.unlink(filePath);
      return undefined;
    }

    return filePath;
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "ENOENT") return undefined;
    throw error;
  }
}

export async function writeFileCache(dir: string, filename: string, bytes: ArrayBuffer): Promise<string> {
  const directory = path.join(cacheRoot(), "files", dir);
  const filePath = path.join(directory, filename);

  await ensureDirectory(directory);
  await fs.writeFile(filePath, Buffer.from(bytes));

  return filePath;
}

export async function readSafeCache<T>(dir: string, key: string): Promise<T | undefined> {
  try {
    return await getJsonCache<T>(dir, key);
  } catch (error) {
    console.warn(`Failed to read cache ${dir}/${key}:`, error);
    return undefined;
  }
}

export async function writeSafeCache<T>(dir: string, key: string, value: T): Promise<void> {
  try {
    await writeJsonCache<T>(dir, key, value);
  } catch (error) {
    console.warn(`Failed to write cache ${dir}/${key}:`, error);
  }
}
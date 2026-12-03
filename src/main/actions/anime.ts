import path from "node:path";
import { copyFile } from "node:fs/promises";
import { eq } from "drizzle-orm";
import { Anime } from "../database/schema/anime";
import { getAnime, updateAnime } from "../database/services/anime-db-service";
import { cacheRoot } from "../services/cache-service";
import { getImage } from "../utils/common";
import { ensureDirectory, pathToCacheURL } from "../utils/common";
import { IMAGE_EXTENSIONS } from "../utils/constants";
import { ResultResponse } from "../types/common";
import { formatAnimeInfo, getAnimeInfo } from "../services/anime/anime-service";

type AnimeImageType = "poster" | "backdrop";

export async function changeAnimeImage(animeId: number, imagePath: string, type: AnimeImageType): Promise<ResultResponse> {
    if (type !== "poster" && type !== "backdrop") {
        return { success: false, message: "Invalid anime image type" };
    }

    if (!getAnime(eq(Anime.id, animeId))) {
        return { success: false, message: "Anime not found" };
    }

    const imageUrl = /^https?:\/\//i.test(imagePath)
        ? imagePath
        : `https://image.tmdb.org/t/p/original${imagePath}`;

    try {
        const image = await getImage(imageUrl, "anime");
        updateAnime(animeId, { [type]: image, [`${type}Filename`]: imagePath });
        return { success: true, message: `Anime ${type} updated successfully` };
    } catch (error) {
        return { success: false, message: `Failed to update anime ${type}: ${error instanceof Error ? error.message : "Unknown error"}` };
    }
}

export async function changeAnime(animeId: number, kitsuId: number): Promise<ResultResponse> {
    const anime = getAnime(eq(Anime.id, animeId));

    if (!anime) return { success: false, message: "Anime not found" };

    const { cacheKey, animeInfo } = await getAnimeInfo(undefined, kitsuId);

    if (!animeInfo) return { success: false, message: `Failed to retrieve anime info for ID ${kitsuId}` };

    const animeData = await formatAnimeInfo(anime?.folder || undefined, animeInfo);

    const updatedAnime = updateAnime(animeId, { ...animeData, cacheKey });

    if (!updatedAnime) return { success: false, message: "Failed to update anime" };

    return { success: true, message: "Anime updated successfully" };
}

export async function changeAnimeTMDBId(animeId: number, tmdbId: number, title: string): Promise<ResultResponse> {
    const anime = getAnime(eq(Anime.id, animeId));

    if (!anime) return { success: false, message: "Anime not found" };

    const updatedAnime = updateAnime(animeId, { tmdbId, tmdbTitle: title });

    if (!updatedAnime) return { success: false, message: "Failed to update anime TMDB ID" };

    return { success: true, message: "Anime updated successfully" };
}

export async function selectLocalAnimeImage(animeId: number, sourcePath: string, type: AnimeImageType): Promise<ResultResponse> {
    if (type !== "poster" && type !== "backdrop") {
        return { success: false, message: "Invalid anime image type" };
    }

    if (!getAnime(eq(Anime.id, animeId))) {
        return { success: false, message: "Anime not found" };
    }

    const sourceFilePath = path.resolve(sourcePath);
    const extension = path.extname(sourceFilePath).toLowerCase();
    if (!IMAGE_EXTENSIONS.includes(extension)) {
        return { success: false, message: "Unsupported image file format" };
    }

    const directory = path.join(cacheRoot(), "images", "anime");
    const filename = `${animeId}-${type}-${path.basename(sourceFilePath)}`;
    const destination = path.join(directory, filename);

    try {
        await ensureDirectory(directory);
        await copyFile(sourceFilePath, destination);
        updateAnime(animeId, { [type]: pathToCacheURL(destination), [`${type}Filename`]: filename });
        return { success: true, message: `Anime ${type} updated successfully` };
    } catch (error) {
        return { success: false, message: `Failed to update anime ${type}: ${error instanceof Error ? error.message : "Unknown error"}` };
    }
}

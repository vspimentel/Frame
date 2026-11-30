import { Anime } from "../../database/schema/anime";
import { getConfig } from "../config-service";
import fs from "fs";
import { getAnime, getAnimeList as getAnimeListDB, saveAnime, updateAnime as updateAnimeDB } from "../../database/services/anime-db-service";
import { and, eq } from "drizzle-orm";
import { getAnilistDetails, getAnilistImage, searchAnimeIds } from "./anilist-service";
import path from "node:path";
import { AnilistMedia } from "../../types/anilist";
import { AnimeDetails, AnimeFolder } from "../../types/anime";
import { VIDEO_EXTENSIONS } from "../../utils/constants";
import { getEpisodes, saveEpisodes } from "../../database/services/episode-db-service";
import { Episode } from "../../database/schema/episodes";

const config = getConfig();

const ANIME_FOLDER = config.animeFolder;
export async function getAnimeList(update = false): Promise<Anime[]> {
    const anime = getAnimeListDB();
    if (anime.length === 0 || update) return getAnimeFromFolder();
    return anime;
}

export async function getAnimeDetails(id: number): Promise<AnimeDetails | undefined> {
    const anime = getAnime(eq(Anime.id, id));

    const episodes = getEpisodes(and(eq(Episode.mediaId, id), eq(Episode.type, "anime")));

    if (!anime) return undefined;
    return {
        anime: anime,
        episodes: episodes,
    };
}

async function getAnimeFromFolder(): Promise<Anime[]> {
    const folders = await getAnimeFolders();
    const animeList: Anime[] = [];
    const notFound: string[] = [];

    for (const folder of folders) {
        const anime = getAnime(eq(Anime.folder, folder));
        if (anime) animeList.push(anime);
        else notFound.push(folder);
    }

    if (notFound.length === 0) return animeList;

    const searchResults = await searchAnimeIds(notFound);

    const ids = [...searchResults.values()].filter((id): id is number => id !== null);
    const details = await getAnilistDetails(ids);

    for (const folder of notFound) {
        if (!searchResults.has(folder)) continue;

        const id = searchResults.get(folder);
        if (!id) {
            try {
                animeList.push(await addAnime(folder));
            } catch (error) {
                console.error(`Failed to add anime for folder "${folder}"`);
            }
            continue;
        }

        const media = details.get(id);

        try {
            animeList.push(await addAnime(folder, media));
        } catch (error) {
            console.error(`Failed to add anime for folder "${folder}"`);
        }
    }

    return animeList;
}

async function getAnimeFolders(): Promise<string[]> {
    if (!ANIME_FOLDER) return [];

    const entries = await fs.promises.readdir(ANIME_FOLDER, {
        withFileTypes: true,
    });

    return entries
        .filter((entry) => entry.isDirectory())
        .map((entry) => entry.name);
}

export function formatAnimeFolder(folder: string, root?: string | null): AnimeFolder | undefined {

    const folderPath = path.join(root || ANIME_FOLDER, folder);

    const videoFiles = fs.readdirSync(folderPath).filter((file) => {
        const ext = path.extname(file).toLowerCase();
        return VIDEO_EXTENSIONS.includes(ext);
    });

    if (videoFiles.length === 0) return undefined;

    return {
        path: folderPath,
        root: root || ANIME_FOLDER,
        name: folder,
        videoFiles: videoFiles,
    };
}

export async function formatAnimeInfo(anilistData?: AnilistMedia): Promise<Partial<Anime>> {
    let poster = "";
    let backdrop = "";

    if (anilistData?.coverImage?.extraLarge) {
        try { poster = (await getAnilistImage(anilistData.coverImage.extraLarge)).path; }
        catch (error) { console.warn("Failed to fetch anime poster:", error); }
    }

    if (anilistData?.bannerImage) {
        try { backdrop = (await getAnilistImage(anilistData?.bannerImage)).path; }
        catch (error) { console.warn("Failed to fetch anime backdrop:", error); }
    }

    return {
        anilistId: anilistData?.id,
        title: anilistData?.title?.romaji,
        originalTitle: anilistData?.title?.native,
        format: anilistData?.format,
        season: anilistData?.season,
        seasonYear: anilistData?.seasonYear,
        description: anilistData?.description,
        genres: JSON.stringify(anilistData?.genres ?? []),
        episodes: anilistData?.episodes,
        poster: poster,
        backdrop: backdrop,
        duration: anilistData?.duration,
        studios: JSON.stringify(anilistData?.studios?.nodes?.map((studio) => studio.name) || []),
    };
}

export async function getAnimeMetadata(folder: AnimeFolder): Promise<Partial<Anime>> {
    return {
        folder: folder.name,
        root: folder.root,
    };
}

async function addAnime(folderPath?: string, anilistData?: AnilistMedia): Promise<Anime> {
    let root: string | undefined;
    let folderName: string | undefined;

    if (folderPath && folderPath.includes(path.sep)) {
        root = path.dirname(folderPath);
        folderName = path.basename(folderPath);
    } else if (folderPath) {
        root = ANIME_FOLDER;
        folderName = folderPath;
    }

    let folder: AnimeFolder | undefined;

    if (folderPath) {
        folder = formatAnimeFolder(folderName!, root);
    }

    if (!folder && !anilistData) {
        throw new Error("Invalid folder path or Anilist data was not found.");
    }

    const cacheKey = (folderName || anilistData?.id?.toString() || "unknown").trim().toLowerCase();

    const animeData = await formatAnimeInfo(anilistData);

    if (!folder) {
        const existingUnlisted = animeData?.id
            ? getAnimeListDB(eq(Anime.anilistId, animeData.id)).find((existing) => !existing.folder)
            : undefined;
        if (existingUnlisted) {
            const updated = updateAnimeDB(existingUnlisted.id, { cacheKey, ...animeData });
            if (updated) return updated;
        }

        return saveAnime({
            cacheKey,
            ...animeData
        })
    }
    const metadata = await getAnimeMetadata(folder);
    const animeDataWithMetadata = { cacheKey, ...animeData, ...metadata };

    const existingUnlisted = animeData?.id
        ? getAnimeListDB(eq(Anime.anilistId, animeData.id)).find((existing) => !existing.folder)
        : undefined;
    if (existingUnlisted) {
        const updated = updateAnimeDB(existingUnlisted.id, animeDataWithMetadata);
        if (updated) return updated;
    }

    const anime = saveAnime(animeDataWithMetadata);

    const episodes = folder.videoFiles.map((videoFile) => ({
        mediaId: anime.id,
        type: "anime",
        filename: videoFile,
        title: videoFile.replace(/\.[^.]+$/, "").replace(/^\s*\d+\.\s*/, "").trim()
    }));

    try {
        saveEpisodes(episodes);
    } catch (error) {
        console.error("Error saving episodes:", error);
    }

    return anime;
}

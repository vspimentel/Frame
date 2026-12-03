import { Anime } from "../../database/schema/anime";
import { getConfig } from "../config-service";
import fs from "fs";
import { getAnime as getAnimeDB, getAnimeList as getAnimeListDB, saveAnime, updateAnime as updateAnimeDB } from "../../database/services/anime-db-service";
import { and, eq } from "drizzle-orm";
import path from "node:path";
import { AnimeDetails, AnimeFolder } from "../../types/anime";
import { VIDEO_EXTENSIONS } from "../../utils/constants";
import { getEpisodes, saveEpisodes } from "../../database/services/episode-db-service";
import { Episode } from "../../database/schema/episodes";
import { getImage, getImageDimensions, normalizeTitle } from "../../utils/common";
import pLimit from "p-limit";
import { readSafeCache } from "../cache-service";
import { KitsuDetails, KitsuMapping } from "../../types/kitsu";
import { getAnimeInfo as getAnimeKitsuInfo, pickBestMatch, searchAnime } from "./kitsu-service";
import { findByExternalId, formatMovieImages, getMovieImages, pickBestMatch as pickBestMatchMoviesTMDB, searchMovies } from "../movies/tmdb-movie-service";
import { getTvShowsImages, pickBestMatch as pickBestMatchTvShowsTMDB } from "../tv/tmdb-tv-service";
import { searchTvShows } from "../tv/tmdb-tv-service";
import console from "node:console";
import { FormattedTMDBImage, TMDBMovieResult, TMDBTvShowResult } from "../../types/tmdb";
import { getAnilistDetails } from "./anilist-service";

const config = getConfig();

const ANIME_FOLDER = config.animeFolder;
export async function getAnimeList(update = false): Promise<Anime[]> {
    const anime = getAnimeListDB();
    if (anime.length === 0 || update) return getAnimeFromFolder();
    return anime;
}

export async function getAnimeDetails(id: number): Promise<AnimeDetails | undefined> {
    const anime = getAnimeDB(eq(Anime.id, id));

    const episodes = getEpisodes(and(eq(Episode.mediaId, id), eq(Episode.type, "anime")));

    if (!anime) return undefined;
    return {
        anime: anime,
        episodes: episodes,
    };
}

async function getAnimeFromFolder(): Promise<Anime[]> {
    const animeFolders = await getAnimeFolders();
    const limit = pLimit(5);
    let newEntries: Anime[] = [];

    await Promise.all(
        animeFolders.map((folder) =>
            limit(async () => {
                try {
                    if (!getAnimeDB(eq(Anime.folder, folder))) {
                        newEntries.push(await addAnime(folder));
                    }
                } catch (error) {
                    console.error(`Failed to process anime folder "${folder}":`, error);
                }
            }),
        ),
    );

    const anilistIds = newEntries.map((anime) => anime.anilistId).filter(Boolean) as number[];

    await addAnilistInfo(anilistIds);

    const animeList = getAnimeListDB();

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


export async function addAnilistInfo(ids: number[]): Promise<void> {

    const details = await getAnilistDetails(ids);

    for (const id of ids) {
        const anime = getAnimeDB(eq(Anime.anilistId, Number(id)));

        if (!anime) {
            console.warn(`Anime with AniList ID ${id} not found in database`);
            continue;
        }

        const info = details.get(id);

        if (!info) {
            console.warn(`AniList details for ID ${id} not found`);
            continue;
        }

        try {
            const description = anime.description ?? info.description ?? "";
            const episodes = anime.episodes ?? info.episodes ?? 0;
            const duration = anime.duration ?? info.duration ?? 0;
            updateAnimeDB(anime!.id, {
                genres: JSON.stringify(info.genres ?? []),
                studios: JSON.stringify(info.studios?.nodes?.map((studio) => studio.name) || []),
                description: description,
                episodes: episodes,
                duration: duration,
            });
        } catch (error) {
            console.error(`Failed to update anime "${anime?.title}"`);
        }
    }
}
export async function getAnimeInfo(folderName?: string, kitsuId?: number): Promise<{ cacheKey: string; animeInfo?: KitsuDetails }> {
    const cacheKey = (folderName || kitsuId?.toString() || "unknown").trim().toLowerCase();

    let animeInfo = await readSafeCache<KitsuDetails>("anime", cacheKey);

    if (kitsuId && animeInfo && Number(animeInfo.data.id) !== kitsuId) animeInfo = undefined;

    if (!animeInfo) {
        if (kitsuId) {
            animeInfo = await getAnimeKitsuInfo(kitsuId, cacheKey);
        } else if (folderName) {
            const results = await searchAnime(normalizeTitle(folderName));
            const pick = pickBestMatch(folderName, results);
            if (results.length > 0) animeInfo = await getAnimeKitsuInfo(Number(pick), cacheKey);
        }
    }

    return { cacheKey, animeInfo };
}

export async function getAnimeImages(tmdbId: number, format: string, type: string): Promise<FormattedTMDBImage[]> {
    const images = format === "movie" ? await getMovieImages(tmdbId) : await getTvShowsImages(tmdbId);
    return formatMovieImages(images[`${type}s` as keyof typeof images], type as "poster" | "backdrop");
}


function dateToSeason(date: Date): string {
    const month = date.getMonth() + 1;
    if (month >= 3 && month <= 5) {
        return "Spring";
    } else if (month >= 6 && month <= 8) {
        return "Summer";
    } else if (month >= 9 && month <= 11) {
        return "Fall";
    } else {
        return "Winter";
    }
}

const SEASON_MARKERS = [
    String.raw`\d+(?:st|nd|rd|th)\s+season`,
    String.raw`(?:first|second|third|fourth|fifth|sixth|seventh|eighth)\s+season`,
    String.raw`(?:the\s+)?final\s+season`,
    String.raw`season\s*\d+`,
    String.raw`(?:part|cour)\s*\d+`,
    String.raw`s\d{1,2}`,
].join("|");

const SEASON_SUFFIX = new RegExp(String.raw`[\s\-–:]+\(?(?:${SEASON_MARKERS})\)?\s*$`, "i");

function normalizeSeasons(value: string): string {
    const original = value.trim();
    let result = original;
    let previous: string;

    do {
        previous = result;
        result = result.replace(SEASON_SUFFIX, "").trim();
    } while (result !== previous);

    return result || original;
}
export async function formatAnimeInfo(folder?: string, animeInfo?: KitsuDetails): Promise<Partial<Anime>> {
    const data = animeInfo?.data;
    const included = animeInfo?.included || [];

    let poster: string | undefined;
    let posterDimensions: { width: number; height: number } | undefined;
    let backdrop: string | undefined;
    let backdropDimensions: { width: number; height: number } | undefined;

    if (data?.attributes.posterImage?.large) {
        try {
            poster = (await getImage(data?.attributes.posterImage.large, "anime"));
            posterDimensions = await getImageDimensions(data?.attributes.posterImage.large);
        }
        catch (error) { console.warn("Failed to fetch anime poster:", error); }
    }

    if (data?.attributes.coverImage?.large) {
        try {
            backdrop = (await getImage(data?.attributes.coverImage.large, "anime"));
            backdropDimensions = await getImageDimensions(data?.attributes.coverImage.large);
        }
        catch (error) { console.warn("Failed to fetch anime backdrop:", error); }
    }

    const mappings = included.filter((item) => item.type === "mappings").map((mapping) => {
        const attributes = mapping.attributes as KitsuMapping;
        return {
            externalSite: attributes.externalSite,
            externalId: attributes.externalId,
        };
    }) || [];

    const anilistId = mappings.find((mapping) => mapping.externalSite === "anilist/anime")?.externalId;
    const theTVDBId = mappings.find((mapping) => mapping.externalSite === "thetvdb")?.externalId;

    let tmdbId: number | undefined;
    let tmdbTitle: string | undefined;
    if (theTVDBId) {
        const formatted = theTVDBId.replace(/\/.*$/, "");
        const result = await findByExternalId(Number(formatted), "tvdb_id");
        if (result) {
            tmdbId = result.id;
            tmdbTitle = "title" in result ? result.title : result.name;
        }
    }

    let tmdbPoster: string | undefined;
    let tmdbBackdrop: string | undefined;

    if (!tmdbId && data) {
        const titles = [...new Set([
            data.attributes.titles.en,
            data.attributes.titles.en_us,
            data.attributes.titles.en_jp,
            data.attributes.titles.en_cn,
            folder,
        ].filter((title): title is string => Boolean(title?.trim())))];

        for (const title of titles) {
            const query = normalizeTitle(title);
            let resultType: "movie" | "tv" | undefined;
            let results: TMDBMovieResult[] | TMDBTvShowResult[] = [];

            if (data.attributes.subtype === "movie") {
                results = await searchMovies(query);
                if (results.length > 0) resultType = "movie";
            }

            if (results.length === 0 && data.attributes.subtype !== "movie") {
                results = await searchTvShows(normalizeSeasons(query));
                if (results.length > 0) resultType = "tv";
            }

            if (results.length === 0 || !resultType) continue;

            const pick = resultType === "movie"
                ? pickBestMatchMoviesTMDB(title, results as TMDBMovieResult[])
                : pickBestMatchTvShowsTMDB(title, results as TMDBTvShowResult[]);

            if (pick) {
                tmdbTitle = resultType === "movie"
                    ? (pick as TMDBMovieResult).title
                    : (pick as TMDBTvShowResult).name;
                tmdbId = pick.id;
            }
            if (pick && !poster && pick.poster_path) {
                tmdbPoster = pick.poster_path;
                try { poster = (await getImage(`https://image.tmdb.org/t/p/original${pick.poster_path}`, "anime")); }
                catch (error) { console.warn("Failed to fetch anime poster:", error); }
            }
            if (pick && !backdrop && pick.backdrop_path) {
                tmdbBackdrop = pick.backdrop_path;
                try { backdrop = (await getImage(`https://image.tmdb.org/t/p/original${pick.backdrop_path}`, "anime")); }
                catch (error) { console.warn("Failed to fetch anime backdrop:", error); }
            }
            break;
        }
    }

    const startDate = data ? new Date(data?.attributes.startDate) : undefined;
    const year = startDate ? startDate.getFullYear() : undefined;
    const season = startDate ? dateToSeason(startDate) : undefined;
    const title = data?.attributes.titles.en_jp || data?.attributes.titles.en_us || data?.attributes.titles.en || data?.attributes.titles.en_cn || "";

    return {
        kitsuId: Number(animeInfo?.data.id),
        tmdbId: tmdbId,
        tmdbTitle: tmdbTitle,
        anilistId: Number(anilistId),
        title: title,
        originalTitle: data?.attributes.titles.ja_jp,
        format: data?.attributes.subtype,
        season: season,
        seasonYear: year,
        description: data?.attributes.description,
        episodes: data?.attributes.episodeCount,
        poster: poster,
        originalPoster: JSON.stringify({
            url: data?.attributes.posterImage?.large,
            width: posterDimensions?.width,
            height: posterDimensions?.height,
        }),
        posterFilename: tmdbPoster ? tmdbPoster : data?.attributes.posterImage?.large,
        backdrop: backdrop,
        backdropFilename: tmdbBackdrop ? tmdbBackdrop : data?.attributes.coverImage?.large,
        originalBackdrop: JSON.stringify({
            url: data?.attributes.coverImage?.large,
            width: backdropDimensions?.width,
            height: backdropDimensions?.height,
        }),
        duration: data?.attributes.episodeLength,
    };
}

export async function getAnimeMetadata(folder: AnimeFolder): Promise<Partial<Anime>> {
    return {
        folder: folder.name,
        root: folder.root,
    };
}

export async function addAnimeEpisodes(anime: Anime, folder: AnimeFolder): Promise<void> {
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
}

async function addAnime(folderPath?: string, kitsuId?: number): Promise<Anime> {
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
        if (!folder) throw new Error("Invalid movie folder: it must exist and contain video files.");
    }

    if (!folder && !kitsuId) {
        throw new Error("Invalid folder path or Kitsu data was not found.");
    }

    const { cacheKey, animeInfo } = await getAnimeInfo(folder?.name || "", kitsuId);

    const animeData = await formatAnimeInfo(folder?.name, animeInfo);

    const sameMovie = animeInfo?.data.id ? getAnimeListDB(eq(Anime.kitsuId, Number(animeInfo.data.id))) : [];

    if (!folder) {
        if (sameMovie.length > 0) throw new Error("This anime is already in your library.");

        return saveAnime({
            ...animeData,
            cacheKey,
        });
    }

    const metadata = await getAnimeMetadata(folder);
    const animeDataWithMetadata = { ...animeData, ...metadata, cacheKey };

    const existingUnlisted = sameMovie.find((existing) => !existing.folder);
    if (existingUnlisted) {
        const updated = updateAnimeDB(existingUnlisted.id, animeDataWithMetadata);
        if (updated) return updated;
    }

    const anime = saveAnime(animeDataWithMetadata);

    await addAnimeEpisodes(anime, folder);

    return anime;
}


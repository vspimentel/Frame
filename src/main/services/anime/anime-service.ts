import { Anime } from "../../database/schema/anime";
import { getConfig } from "../config-service";
import fs from "fs";
import { getAnime as getAnimeDB, getAnimeList as getAnimeListDB, saveAnime, updateAnime as updateAnimeDB } from "../../database/services/anime-db-service";
import { getEpisodes as getEpisodesDB, updateEpisodes } from "../../database/services/episode-db-service";
import { eq } from "drizzle-orm";
import path from "node:path";
import { AnimeDetails, AnimeFolder } from "../../types/anime";
import { VIDEO_EXTENSIONS } from "../../utils/constants";
import { saveEpisode, saveEpisodes } from "../../database/services/episode-db-service";
import { Episode, NewEpisode } from "../../database/schema/episodes";
import { getImage, getImageDimensions, getMostFrequent, normalizeTitle } from "../../utils/common";
import { formatMovieImages, getMovieImages, getMovieInfo } from "../movies/tmdb-movie-service";
import { getTvShowSeason, getTVShowInfo, getTvShowsImages } from "../tv/tmdb-tv-service";
import console from "node:console";
import { FormattedTMDBImage, TMDBMultiResult } from "../../types/tmdb";
import { getAnilistDetails, getAnimeCharacters, getAnimeCrew, getAnimeRecommendations, getAnimeReviews, searchAnimeIds } from "./anilist-service";
import { buildEpisodeIndex, findEpisodeFile } from "../tv/episode-service";
import { VideoMetadata } from "../../types/common";
import { getVideoMetadata } from "../metadata-service";
import { AnilistCharacter, AnilistCrew, AnilistMedia, AnilistRecommendation, AnilistReview } from "../../types/anilist";
import { getAnimeMapping } from "./mapping-service";
import { pickBestMatch, searchMedia } from "./tmdb-multi-service";
import { EpisodeIndex } from "../../types/episodes";
import { AnimeEpisode } from "#types/anime";
import { readSafeCache } from "../cache-service";

const config = getConfig();

const ANIME_FOLDER = config.animeFolder;
export async function getAnimeList(update = false): Promise<Anime[]> {
    const anime = getAnimeListDB();
    if (anime.length === 0 || update) return getAnimeFromFolder();
    return anime;
}

export async function getAnimeDetails(id: number): Promise<AnimeDetails | undefined> {
    const anime = getAnimeDB(eq(Anime.id, id));

    if (!anime) return undefined;

    const anilistId = anime.anilistId;

    const [charactersResults, crewResults, reviews, recommendationsResults] = await Promise.all([
        anilistId ? (await readSafeCache<AnilistCharacter[]>("anime-characters", anilistId.toString())) ?? await getAnimeCharacters(anilistId) : [],
        anilistId ? (await readSafeCache<AnilistCrew[]>("anime-crew", anilistId.toString())) ?? await getAnimeCrew(anilistId) : [],
        anilistId ? (await readSafeCache<AnilistReview[]>("anime-reviews", anilistId.toString())) ?? await getAnimeReviews(anilistId) : [],
        anilistId ? (await readSafeCache<AnilistRecommendation[]>("anime-recommendations", anilistId.toString())) ?? await getAnimeRecommendations(anilistId) : [],
    ]);

    const importantRoles = ["Original Creator", "Character Design", "Sound Director", "Animation Director", "Music", "Theme Song Performance", "Script"];
    const crew = [...(crewResults ?? [])].sort((a, b) => {
        const aName = a.node?.name?.full || "";
        const bName = b.node?.name?.full || "";

        const aIsDirector = a.role === "Director";
        const bIsDirector = b.role === "Director";

        if (aIsDirector && bIsDirector) return aName.localeCompare(bName);
        if (aIsDirector) return -1;
        if (bIsDirector) return 1;

        const aImportant = importantRoles.some((role) => a.role?.includes(role));
        const bImportant = importantRoles.some((role) => b.role?.includes(role));

        if (aImportant && !bImportant) return -1;
        if (!aImportant && bImportant) return 1;

        if (a.node.favourites === b.node.favourites) return aName.localeCompare(bName);

        return b.node.favourites - a.node.favourites;
    });

    const roleOrder: Record<string, number> = {
        MAIN: 1,
        SUPPORTING: 2,
        BACKGROUND: 3,
    };

    const characters = [...(charactersResults ?? [])].sort((a, b) => {
        const aName = a.node?.name?.full || "";
        const bName = b.node?.name?.full || "";

        const aOrder = roleOrder[a.role] ?? 99;
        const bOrder = roleOrder[b.role] ?? 99;

        if (aOrder !== bOrder) return aOrder - bOrder;

        if (a.node.favourites === b.node.favourites) return aName.localeCompare(bName);

        return b.node.favourites - a.node.favourites;
    });


    const recommendations: AnilistRecommendation[] = (recommendationsResults?.slice(0, 10) ?? []).map((recommendation) => {
        const existingAnime = getAnimeDB(eq(Anime.anilistId, recommendation.node.mediaRecommendation.id));
        if (existingAnime) recommendation.node.mediaRecommendation.library_id = existingAnime.id;
        return recommendation;
    });


    return {
        anime: anime,
        characters: characters,
        crew: crew,
        reviews: reviews,
        recommendations: recommendations,
    };
}

async function getAnimeFromFolder(): Promise<Anime[]> {
    const folders = await getAnimeFolders();
    const animeList: Anime[] = [];
    const notFound: string[] = [];

    for (const folder of folders) {
        const anime = getAnimeDB(eq(Anime.folder, folder));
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
                console.error(`Failed to add anime for folder "${folder}": ${error}`);
            }
            continue;
        }

        const media = details.get(id);

        try {
            animeList.push(await addAnime(folder, media));
        } catch (error) {
            console.error(`Failed to add anime for folder "${folder}", Anilist ID "${id}": ${error}`);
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

export async function getAnimeImages(tmdbId: number, format: string, type: string): Promise<FormattedTMDBImage[]> {
    const images = format === "MOVIE" ? await getMovieImages(tmdbId) : await getTvShowsImages(tmdbId);
    return formatMovieImages(images[`${type}s` as keyof typeof images], type as "poster" | "backdrop");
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
export async function formatAnimeInfo(anilistData: AnilistMedia, folder?: string): Promise<Partial<Anime>> {
    let poster: string | undefined;
    let posterDimensions: { width: number; height: number } | undefined;
    let backdrop: string | undefined;
    let backdropDimensions: { width: number; height: number } | undefined;

    if (anilistData?.coverImage?.extraLarge) {
        try {
            poster = (await getImage(anilistData?.coverImage?.extraLarge, "anime"));
            posterDimensions = await getImageDimensions(anilistData?.coverImage?.extraLarge);
        }
        catch (error) { console.warn("Failed to fetch anime poster:", error); }
    }

    if (anilistData?.bannerImage) {
        try {
            backdrop = (await getImage(anilistData?.bannerImage, "anime"));
            backdropDimensions = await getImageDimensions(anilistData?.bannerImage);
        }
        catch (error) { console.warn("Failed to fetch anime backdrop:", error); }
    }

    const mapping = await getAnimeMapping(anilistData.id);

    let tmdbId = mapping?.tmdbId ?? null;
    let seasonNumber = anilistData?.format !== "MOVIE" && mapping?.type !== "MOVIE" ? mapping?.season ?? null : null;
    let format = mapping?.type !== "MOVIE" ? anilistData?.format ?? null : "MOVIE";

    let tmdbTitle: string | undefined;

    if (tmdbId) {
        const cacheKey = `anime-${anilistData.id}`;

        if (mapping?.type === "MOVIE") {
            tmdbTitle = (await getMovieInfo(tmdbId, cacheKey)).title
        } else {
            tmdbTitle = (await getTVShowInfo(tmdbId, cacheKey)).name
        }
    } else {
        const titles = [...new Set([
            anilistData?.title?.romaji,
            anilistData?.title?.english,
            anilistData?.title?.native,
            folder,
        ].filter((title): title is string => Boolean(title?.trim())))];

        for (const title of titles) {
            const query = normalizeTitle(title);
            let results: TMDBMultiResult[] = [];

            results = await searchMedia(normalizeSeasons(query));

            if (results.length <= 0) continue;

            const pick = pickBestMatch(query, results);

            if (pick) {
                tmdbTitle = pick.title
                tmdbId = pick.id;
            }
            break;
        }
    }

    return {
        tmdbId: tmdbId,
        tmdbTitle: tmdbTitle,
        anilistId: anilistData?.id,
        title: anilistData?.title?.romaji || anilistData?.title?.english,
        originalTitle: anilistData?.title?.native,
        format: format,
        season: anilistData?.season,
        seasonYear: anilistData?.seasonYear,
        seasonNumber: seasonNumber,
        description: anilistData?.description,
        episodes: anilistData?.episodes,
        genres: JSON.stringify(anilistData?.genres ?? []),
        studios: JSON.stringify(anilistData?.studios?.nodes?.map((studio) => studio.name) || []),
        poster: poster,
        originalPoster: JSON.stringify({
            url: anilistData?.coverImage?.extraLarge,
            width: posterDimensions?.width,
            height: posterDimensions?.height,
        }),
        posterFilename: anilistData?.coverImage?.extraLarge,
        backdrop: backdrop,
        backdropFilename: anilistData?.bannerImage,
        originalBackdrop: JSON.stringify({
            url: anilistData?.bannerImage,
            width: backdropDimensions?.width,
            height: backdropDimensions?.height,
        }),
        duration: anilistData?.duration,
    };
}

const chooseLanguage = (available: string[], preferred: string[]): string => {
    for (let preferredLanguage of preferred) {
        if (preferredLanguage === "original") preferredLanguage = 'ja';
        const match = available.find((language) => language.split("-")[0] === preferredLanguage);
        if (match) return match;
    }
    return available[0] || "";
};

export async function addAnimeEpisodes(anime: Anime): Promise<void> {
    let folder: AnimeFolder | undefined;
    if (anime.folder && anime.root) {
        folder = formatAnimeFolder(anime.folder, anime.root);
        if (!folder) throw new Error("Invalid movie folder: it must exist and contain video files.");
    }

    if (!anime.tmdbId || anime.seasonNumber === null || !anime.cacheKey) {
        console.error(`Cannot add episodes for anime "${anime.title || anime.folder}" because it is missing required TMDB ID or season number.`);
        return;
    }

    let episodeFiles: EpisodeIndex | undefined;
    if (folder) {
        episodeFiles = buildEpisodeIndex(folder.videoFiles);
    }

    const tmdbEpisodes = (await getTvShowSeason(anime.tmdbId, anime.seasonNumber, anime.cacheKey))?.episodes || [];

    let episodes: NewEpisode[] = [];

    if (tmdbEpisodes.length > 0) {
        episodes = await Promise.all(tmdbEpisodes.map(async (episode, index) => {
            let episodeFile: string | undefined;

            if (episodeFiles) {
                episodeFile = findEpisodeFile(episodeFiles, index + 1);
            }

            let thumbnail: string | undefined;
            if (episode.still_path) {
                try { thumbnail = (await getImage(`https://image.tmdb.org/t/p/w500${episode.still_path}`, "anime")); }
                catch (error) { console.warn("Failed to fetch anime thumbnail:", error); }
            }

            return {
                mediaId: anime.id,
                type: "anime",
                filename: episodeFile,
                title: episode.name,
                number: episode.episode_number,
                duration: episode.runtime,
                description: episode.overview,
                airDate: episode.air_date,
                thumbnail: thumbnail,
            }
        }))
    } else if (episodeFiles) {
        episodes = Array.from(episodeFiles.byNumber, ([number, files]) => ({
            mediaId: anime.id,
            type: "anime",
            filename: files[0],
            number: number,
            title: files[0],
        }));
    }

    try {
        saveEpisodes(episodes);
    } catch (error) {
        console.error("Error saving episodes:", error);
    }
}

export async function addAnimeMovie(anime: Anime): Promise<void> {
    let folder: AnimeFolder | undefined;

    if (anime.folder && anime.root) {
        folder = formatAnimeFolder(anime.folder, anime.root);
        if (!folder) throw new Error("Invalid movie folder: it must exist and contain video files.");
    }

    let metadata: VideoMetadata | undefined;

    if (folder) {
        try {
            metadata = await getVideoMetadata(folder.path, folder.videoFiles[0]);
        } catch (error) {
            console.error(`Failed to get metadata for anime movie "${folder.name}":`, error);
        }
    }

    const audioLanguages = metadata?.audioLanguages || [];
    const subtitleLanguages = metadata?.subtitleLanguages || [];

    saveEpisode({
        mediaId: anime.id,
        type: "anime",
        filename: folder ? folder.videoFiles[0] : undefined,
        title: anime.title,
        number: 1,
        filesize: metadata?.filesize,
        resolution: JSON.stringify(metadata?.resolution || {}),
        videoCodec: metadata?.videoCodec,
        audioCodecs: JSON.stringify(metadata?.audioCodecs || []),
        audioLanguages: JSON.stringify(metadata?.audioLanguages || []),
        subtitleLanguages: JSON.stringify(metadata?.subtitleLanguages || []),
        ohash: metadata?.ohash,
    });

    updateAnimeDB(anime.id, {
        selectedAudioLanguage: chooseLanguage(audioLanguages, config.animePreferences.audioLanguage),
        selectedSubtitleLanguage: chooseLanguage(subtitleLanguages, config.animePreferences.subtitleLanguage),
    });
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
        if (!folder) throw new Error("Invalid movie folder: it must exist and contain video files.");
    }

    if (!folder && !anilistData) {
        throw new Error("Invalid folder path or Anilist data was not found.");
    }

    const cacheKey = (folderName || anilistData?.id?.toString() || "unknown").trim().toLowerCase();

    const animeData = anilistData ? await formatAnimeInfo(anilistData, folder?.name) : {};

    const sameAnime = animeData.id ? getAnimeDB(eq(Anime.anilistId, animeData.id)) : undefined;

    if (!folder) {
        if (sameAnime) throw new Error("This anime is already in your library.");

        return saveAnime({
            ...animeData,
            cacheKey,
        });
    }

    const animeDataWithPath = {
        ...animeData,
        cacheKey,
        folder: folder.name,
        root: folder.root
    };

    if (sameAnime) {
        const updated = updateAnimeDB(sameAnime.id, animeDataWithPath);
        if (updated) return updated;
    }

    const anime = saveAnime(animeDataWithPath);

    if (anime.format === "MOVIE") {
        await addAnimeMovie(anime);
    } else {
        await addAnimeEpisodes(anime);
    }
    return anime;
}

export async function getAnimeEpisodes(animeId: number): Promise<AnimeEpisode[]> {
    const anime = getAnimeDB(eq(Anime.id, animeId));

    if (!anime) throw new Error(`Anime with ID ${animeId} not found.`);

    let episodes = getEpisodesDB(eq(Episode.mediaId, anime.id));

    if (!anime.anilistId || (anime.format !== "MOVIE" && !anime.metadataRead && episodes.length === anime.episodes)) {
        episodes = await readEpisodesMetadata(anime, episodes);
    }

    return episodes;
}

async function readEpisodesMetadata(anime: Anime, episodes: Episode[]): Promise<Episode[]> {
    const updatedEpisodes: Partial<NewEpisode>[] = [];

    if (!anime.folder || !anime.root) {
        throw new Error(`Cannot read metadata for anime "${anime.title || anime.folder}" because it is missing folder or root path.`);
    }

    const folder = path.join(anime.root, anime.folder);

    for (const episode of episodes) {
        if (!episode.filename) continue;

        try {
            const metadata = await getVideoMetadata(folder, episode.filename);

            updatedEpisodes.push({
                id: episode.id,
                filesize: metadata.filesize,
                resolution: JSON.stringify(metadata.resolution || {}),
                videoCodec: metadata.videoCodec,
                audioCodecs: JSON.stringify(metadata.audioCodecs || []),
                audioLanguages: JSON.stringify(metadata.audioLanguages || []),
                subtitleLanguages: JSON.stringify(metadata.subtitleLanguages || []),
                ohash: metadata.ohash,
            });
        } catch (error) {
            console.error(`Failed to read metadata for episode "${episode.title || episode.filename}" of anime "${anime.title || anime.folder}":`, error);
        }
    }

    updateEpisodes(updatedEpisodes);

    const episodesWithMetadata = getEpisodesDB(eq(Episode.mediaId, anime.id));

    const audioLanguages = JSON.parse(getMostFrequent(episodesWithMetadata.map((ep) => ep.audioLanguages || "[]")) || "[]");
    const subtitleLanguages = JSON.parse(getMostFrequent(episodesWithMetadata.map((ep) => ep.subtitleLanguages || "[]")) || "[]");

    updateAnimeDB(anime.id, {
        metadataRead: 1,
        selectedAudioLanguage: chooseLanguage(audioLanguages, config.animePreferences.audioLanguage),
        selectedSubtitleLanguage: chooseLanguage(subtitleLanguages, config.animePreferences.subtitleLanguage),
    });

    return episodesWithMetadata;
}

export async function getLocalEpisodeFiles(animeId: number): Promise<string[]> {
    const anime = getAnimeDB(eq(Anime.id, animeId));

    if (!anime) throw new Error(`Anime with ID ${animeId} not found.`);

    if (!anime.folder || !anime.root) {
        throw new Error(`Cannot get local episode files for anime "${anime.title || anime.folder}" because it is missing folder or root path.`);
    }

    const folder = formatAnimeFolder(anime.folder, anime.root);

    if (!folder) throw new Error(`Anime folder "${anime.folder}" does not exist or does not contain video files.`);

    return folder.videoFiles;
}
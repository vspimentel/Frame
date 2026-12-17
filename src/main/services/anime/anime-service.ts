import { Anime } from "../../database/schema/anime";
import { getConfig } from "../config-service";
import fs from "fs";
import { getAnime, getAnimeList as getAnimeListDB, saveAnime, updateAnime } from "../../database/services/anime-db-service";
import { getEpisode, getEpisodes, updateEpisodes } from "../../database/services/episode-db-service";
import { and, eq } from "drizzle-orm";
import path from "node:path";
import { AnimeDetails, AnimeFolder } from "../../types/anime";
import { SUBTITLE_EXTENSIONS, VIDEO_EXTENSIONS } from "../../utils/constants";
import { saveEpisode, saveEpisodes } from "../../database/services/episode-db-service";
import { Episode, NewEpisode } from "../../database/schema/episodes";
import { getImage, getImageDimensions, mostFrequent, normalizeTitle, safeParse } from "../../utils/common";
import { formatMovieImages, getMovieImages, getMovieInfo } from "../movies/tmdb-movie-service";
import { getTvShowSeason, getTVShowInfo, getTvShowImages } from "../tv/tmdb-tv-service";
import { FormattedTMDBImage, TMDBEpisode, TMDBMultiResult } from "../../types/tmdb";
import { getAnilistDetails, getAnimeExtras, searchAnimeIds } from "./anilist-service";
import { buildEpisodeFileIndex, findEpisodeFile, findSubtitleFiles } from "../tv/episode-service";
import { SubtitleFile, VideoMetadata } from "../../types/common";
import { getSubtitleLanguage, getVideoMetadata } from "../metadata-service";
import { AnilistMedia, AnilistRecommendation, AnimeExtras } from "../../types/anilist";
import { getAnimeMapping } from "./mapping-service";
import { pickBestMatch, searchMedia } from "./tmdb-multi-service";
import { ActivityEpisode, EpisodeFileIndex } from "../../types/episodes";
import { readSafeCache } from "../cache-service";
import { getReview, getReviewsForMedia, updateReview } from "../../database/services/review-db-service";
import { validators } from "../../actions/general";
import { Activity } from "../../database/schema/activity";
import { MovieUnlisted } from "../../database/schema/movies-unlisted";
import { deleteMovieUnlisted, getMovieUnlisted } from "../../database/services/movie-unlisted-db-service";
import { Review } from "../../database/schema/review";
import { getActivities, updateActivity } from "../../database/services/activity-db-service";
import { getEpisodeGroups } from "../../database/services/episode-group-db-service";
import { EpisodeGroup } from "../../database/schema/episode-groups";
import { APP_STATUS, getAnilistEntry } from "./anilist-auth-service";
import { deleteAnimeUnlisted, getAnimeUnlisted } from "../../database/services/anime-unlisted-db-service";
import { AnimeUnlisted } from "../../database/schema";
export async function getAnimeList(update?: boolean): Promise<Anime[]> {
    const TMDB_KEY = getConfig().tmdbApiKey;

    if (!TMDB_KEY) return getAnimeListDB();

    const animeList = getAnimeListDB();
    if (animeList.length === 0 || update) return getAnimeFromFolder();
    return animeList;
}

export async function getAnimeDetails(id: number): Promise<AnimeDetails | undefined> {
    const anime = getAnime(eq(Anime.id, id));

    if (!anime) return undefined;

    const myReviews = getReviewsForMedia(id, anime.anilistId || anime.id);
    const episodeGroups = getEpisodeGroups(eq(EpisodeGroup.mediaId, id));

    if (!anime.anilistId) return {
        anime,
        myReviews,
        episodeGroups,
    }

    const anilistId = anime.anilistId;
    const anilistExtras = anilistId ? (await readSafeCache<AnimeExtras>("anime-extras", String(anilistId))) ?? await getAnimeExtras(anilistId) : null;

    const recommendations: AnilistRecommendation[] = (anilistExtras?.recommendations?.slice(0, 10) ?? []).map((recommendation) => {
        const existingAnime = getAnime(eq(Anime.anilistId, recommendation.mediaRecommendation.id));
        if (existingAnime) recommendation.mediaRecommendation.library_id = existingAnime.id;
        return recommendation;
    });

    return {
        anime: anime,
        myReviews: myReviews,
        episodeGroups: episodeGroups,
        characters: anilistExtras?.characters,
        crew: anilistExtras?.staff,
        reviews: anilistExtras?.reviews,
        recommendations: recommendations,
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
            try { animeList.push(await addAnime(folder)); }
            catch (error) { console.error(`Failed to add anime for folder "${folder}": ${error}`); }
            continue;
        }

        const media = details.get(id);

        try { animeList.push(await addAnime(folder, media)); }
        catch (error) { console.error(`Failed to add anime for folder "${folder}", Anilist ID "${id}": ${error}`); }
    }

    return animeList;
}

async function getAnimeFolders(): Promise<string[]> {
    const ANIME_FOLDER = getConfig().animeFolder;

    if (!ANIME_FOLDER) return [];

    const entries = await fs.promises.readdir(ANIME_FOLDER, {
        withFileTypes: true,
    });

    return entries
        .filter((entry) => entry.isDirectory())
        .map((entry) => entry.name);
}

export function formatAnimeFolder(folder: string, root?: string | null): AnimeFolder | undefined {
    const ANIME_FOLDER = getConfig().animeFolder;

    const folderPath = path.join(root || ANIME_FOLDER, folder);

    if (!validators["anime"](folderPath)) return undefined;

    let files: string[];
    let folders: string[];

    try {
        files = fs.readdirSync(folderPath, { withFileTypes: true })
            .filter((entry) => entry.isFile())
            .map((entry) => entry.name);

        folders = fs.readdirSync(folderPath, { withFileTypes: true })
            .filter((entry) => entry.isDirectory())
            .map((entry) => entry.name);
    } catch {
        return undefined;
    }

    const withExtension = (extensions: string[]) =>
        files.filter((file) => extensions.includes(path.extname(file).toLowerCase()));

    const videoFiles = withExtension(VIDEO_EXTENSIONS);

    let subtitleFiles: string[] = [];
    const subtitleFolder = folders.find((folder) => folder.toLowerCase() === "subtitles" || folder.toLowerCase() === "subs");
    if (subtitleFolder) {
        const subtitleFolderPath = path.join(folderPath, subtitleFolder);
        subtitleFiles = fs.readdirSync(subtitleFolderPath, { withFileTypes: true })
            .filter((entry) => entry.isFile())
            .map((entry) => entry.name)
            .filter((file) => SUBTITLE_EXTENSIONS.includes(path.extname(file).toLowerCase()));
    }

    return {
        path: folderPath,
        root: root || ANIME_FOLDER,
        name: folder,
        videoFiles: videoFiles,
        subtitleFolder: subtitleFolder,
        subtitleFiles: subtitleFiles,
        torrentFiles: withExtension([".torrent"]),
    };
}

export async function getAnimeImages(tmdbId: number, format: string, type: string): Promise<FormattedTMDBImage[]> {
    const images = format === "MOVIE" ? await getMovieImages(tmdbId) : await getTvShowImages(tmdbId);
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
        catch (error) {
            console.warn("Failed to fetch anime poster:", error);
        }
    }

    if (anilistData?.bannerImage) {
        try {
            backdrop = (await getImage(anilistData?.bannerImage, "anime"));
            backdropDimensions = await getImageDimensions(anilistData?.bannerImage);
        }
        catch (error) {
            console.warn("Failed to fetch anime backdrop:", error);
        }
    }

    const mapping = await getAnimeMapping(anilistData.id);

    let tmdbId = mapping?.tmdbId ?? null;
    let seasonNumber = anilistData?.format !== "MOVIE" && mapping?.type !== "MOVIE" ? mapping?.season ?? null : null;
    let format = mapping?.type !== "MOVIE" ? anilistData?.format ?? null : "MOVIE";

    let tmdbTitle: string | undefined;

    if (tmdbId) {
        if (mapping?.type === "MOVIE") tmdbTitle = (await getMovieInfo(tmdbId)).title
        else tmdbTitle = (await getTVShowInfo(tmdbId)).name
    } else {
        const titles = [...new Set([
            anilistData?.title?.romaji,
            anilistData?.title?.english,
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
    if (anime.folder && anime.root) folder = formatAnimeFolder(anime.folder, anime.root);

    if (!anime.tmdbId || anime.seasonNumber === null) throw new Error(`Cannot add episodes for anime "${anime.title || anime.folder}" because it is missing required TMDB ID or season number.`);

    let episodeIndex: EpisodeFileIndex | undefined;
    let subtitleIndex: EpisodeFileIndex | undefined;

    if (folder) {
        episodeIndex = buildEpisodeFileIndex(folder.videoFiles);
        subtitleIndex = buildEpisodeFileIndex(folder.subtitleFiles);
    }

    let tmdbEpisodes: TMDBEpisode[] = [];
    try { tmdbEpisodes = (await getTvShowSeason(anime.tmdbId, anime.seasonNumber))?.episodes || []; }
    catch (error) { throw new Error(`Failed to fetch episodes for anime "${anime.title || anime.folder}" from TMDB`); }

    let episodes: NewEpisode[] = await Promise.all(tmdbEpisodes.map(async (episode, index) => {
        let episodeFile: string | undefined;

        if (episodeIndex) episodeFile = findEpisodeFile(episodeIndex, index + 1)[0];

        let subtitleFiles: SubtitleFile[] = [];

        if (subtitleIndex && folder?.subtitleFolder) subtitleFiles = findSubtitleFiles(subtitleIndex, index + 1, folder);

        let thumbnail: string | undefined;

        if (episode.still_path) {
            try { thumbnail = (await getImage(`https://image.tmdb.org/t/p/w500${episode.still_path}`, "anime")); }
            catch (error) { console.warn("Failed to fetch anime thumbnail:", error); }
        }

        return {
            mediaId: anime.id,
            type: "anime",
            tmdbId: episode.id,
            filename: episodeFile,
            subtitleFiles: JSON.stringify(subtitleFiles),
            title: episode.name,
            number: index + 1,
            duration: episode.runtime,
            description: episode.overview,
            airDate: episode.air_date,
            thumbnail: thumbnail,
        }
    }))

    try {
        saveEpisodes(episodes);
        if (folder?.subtitleFolder) updateAnime(anime.id, { subtitleFolder: folder.subtitleFolder });
    } catch (error) {
        console.error("Error saving episodes:", error);
    }
}

export async function addAnimeMovie(anime: Anime): Promise<void> {
    const preferredAudioLanguages = getConfig().animePreferences.audioLanguage || ["eng"];
    const preferredSubtitleLanguages = getConfig().animePreferences.subtitleLanguage || ["eng"];

    let folder: AnimeFolder | undefined;

    if (anime.folder && anime.root) folder = formatAnimeFolder(anime.folder, anime.root);

    let metadata: VideoMetadata | undefined;
    let subtitleFiles: SubtitleFile[] = [];

    if (folder) {
        try { metadata = await getVideoMetadata(folder.path, folder.videoFiles[0]); }
        catch (error) { throw new Error(`Failed to get metadata for anime movie "${folder.name}"`); }

        subtitleFiles = fs.readdirSync(folder.path, { withFileTypes: true })
            .filter((entry) => entry.isFile())
            .map((entry) => entry.name)
            .filter((file) => SUBTITLE_EXTENSIONS.includes(path.extname(file).toLowerCase()))
            .map((file) => {
                const path = folder!.path
                try { return { file, language: getSubtitleLanguage(path, file) }; }
                catch (error) { return { file, language: `und` }; }
            });
    }

    const audioLanguages = metadata?.audioLanguages || [];
    const subtitleLanguages = [...new Set([...subtitleFiles.map((item) => item.language), ...(metadata?.subtitleLanguages || [])])];

    saveEpisode({
        mediaId: anime.id,
        type: "anime",
        filename: folder ? folder.videoFiles[0] : undefined,
        title: anime.title,
        number: 1,
        tmdbId: anime.tmdbId,
        filesize: metadata?.filesize,
        resolution: JSON.stringify(metadata?.resolution || {}),
        videoCodec: metadata?.videoCodec,
        audioCodecs: JSON.stringify(metadata?.audioCodecs || []),
        audioLanguages: JSON.stringify(metadata?.audioLanguages || []),
        subtitleLanguages: JSON.stringify(metadata?.subtitleLanguages || []),
        subtitleFiles: JSON.stringify(subtitleFiles),
        ohash: metadata?.ohash,
    });

    updateAnime(anime.id, {
        selectedAudioLanguage: chooseLanguage(audioLanguages, preferredAudioLanguages),
        selectedSubtitleLanguage: chooseLanguage(subtitleLanguages, preferredSubtitleLanguages),
    });
}

export async function updateActivities(anime: Anime): Promise<void> {
    const activities = getActivities(eq(Activity.mediaApiId, anime.anilistId!));
    if (activities.length > 0) {
        const animeUnlisted = getAnimeUnlisted(eq(AnimeUnlisted.id, activities[0].mediaId));

        if (animeUnlisted) deleteAnimeUnlisted(animeUnlisted.id);

        const sortedActivities = activities.sort(
            (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime(),
        );

        for (const activity of sortedActivities) {
            updateActivity(activity.id, {
                mediaId: anime.id,
                mediaApiId: anime.anilistId,
            });
            if (activity.reviewId) {
                const review = getReview(eq(Review.id, activity.reviewId));
                if (review) updateReview(review.id, { mediaId: anime.id });
            }
            if (activity.kind === 'episodes-watched') {
                const episodes = JSON.parse(activity.episodes || '[]') as ActivityEpisode[];
                const newEpisodes = episodes.map((episode) => {
                    const episodeDB = getEpisode(and(
                        eq(Episode.mediaId, anime.id),
                        eq(Episode.number, episode.number)
                    ));
                    return {
                        id: episodeDB?.id,
                        number: episode.number,
                        title: episodeDB?.title,
                    }
                })
                updateActivity(activity.id, { episodes: JSON.stringify(newEpisodes) });
            }
        }
    }
}

export async function addAnime(folderPath?: string, anilistData?: AnilistMedia): Promise<Anime> {
    const ANIME_FOLDER = getConfig().animeFolder;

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

    if (!folder && !anilistData) throw new Error("Invalid folder path or Anilist data was not found.");

    const animeData = anilistData ? await formatAnimeInfo(anilistData, folder?.name) : {};

    if (anilistData?.countryOfOrigin && anilistData?.countryOfOrigin !== "JP") throw new Error(`Korean and Chinese cartoons are not anime.`);

    const sameAnime = animeData.id ? getAnime(eq(Anime.anilistId, animeData.id)) : undefined;

    let newAnime: Anime | undefined;

    if (!folder) {
        if (sameAnime) throw new Error("This anime is already in your library.");
        newAnime = saveAnime(animeData);
    } else {
        const animeDataWithPath = { ...animeData, folder: folder.name, root: folder.root };
        if (sameAnime && !sameAnime.folder) {
            const updated = updateAnime(sameAnime.id, animeDataWithPath);
            if (updated) return updated;
        }

        newAnime = saveAnime(animeDataWithPath);
    }

    try {
        if (newAnime.format === "MOVIE") await addAnimeMovie(newAnime);
        else await addAnimeEpisodes(newAnime);
    } catch (error) {
        console.error(`Failed to add episodes for anime "${newAnime.title || newAnime.folder}":`, error);
    }

    if (newAnime.anilistId) {
        await updateActivities(newAnime);
        const entry = await getAnilistEntry(newAnime.anilistId);
        if (entry) {
            newAnime = updateAnime(newAnime.id, {
                rating: entry?.score,
                status: entry?.status ? APP_STATUS[entry?.status] : null,
                episodesWatched: entry?.progress,
                repeated: entry?.repeat,
            });
        }
    }

    return newAnime;
}

export async function getAnimeEpisodes(animeId: number): Promise<Episode[]> {
    const anime = getAnime(eq(Anime.id, animeId));

    if (!anime) throw new Error(`Anime with ID ${animeId} not found.`);

    let episodes = getEpisodes(eq(Episode.mediaId, anime.id));

    if (anime.folder && anime.format !== "MOVIE" && !anime.metadataRead && (!anime.anilistId || episodes.length === anime.episodes)) {
        episodes = await readAnimeEpisodesMetadata(anime, episodes);
    }

    return episodes;
}

async function readAnimeEpisodesMetadata(anime: Anime, episodes: Episode[]): Promise<Episode[]> {
    const preferredAudioLanguages = getConfig().animePreferences.audioLanguage || ["eng"];
    const preferredSubtitleLanguages = getConfig().animePreferences.subtitleLanguage || ["eng"];

    const updatedEpisodes: Partial<NewEpisode>[] = [];

    if (!anime.folder || !anime.root) throw new Error(`Cannot read metadata for anime "${anime.title || anime.folder}" because it is missing folder or root path.`);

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

    const episodesWithMetadata = getEpisodes(eq(Episode.mediaId, anime.id));

    const audioLanguages = mostFrequent(episodesWithMetadata.map(ep => ep.audioLanguages || "[]"));
    const subtitleVideoLanguages = mostFrequent(episodesWithMetadata.map(ep => ep.subtitleLanguages || "[]"));
    const subtitleFileLanguages = mostFrequent(episodesWithMetadata.map(ep => ep.subtitleFiles || "[]"));

    const parsedAudio = safeParse<string[]>(audioLanguages, []);
    const parsedSubtitleVideo = safeParse<string[]>(subtitleVideoLanguages, []);
    const parsedSubtitleFile = safeParse<SubtitleFile[]>(subtitleFileLanguages, []);

    const subtitleLanguages = [...new Set([...parsedSubtitleVideo, ...parsedSubtitleFile.map(file => file.language)])];

    updateAnime(anime.id, {
        selectedAudioLanguage: chooseLanguage(parsedAudio, preferredAudioLanguages),
        selectedSubtitleLanguage: chooseLanguage(subtitleLanguages, preferredSubtitleLanguages),
        metadataRead: 1,
    });


    return episodesWithMetadata;
}

export async function getLocalEpisodeFiles(animeId: number, excludeAssignedEpisodes = false): Promise<string[]> {
    const anime = getAnime(eq(Anime.id, animeId));

    if (!anime) throw new Error(`Anime with ID ${animeId} not found.`);

    if (!anime.folder || !anime.root) throw new Error(`Cannot get local episode files for anime "${anime.title || anime.folder}" because it is missing folder or root path.`);

    const folder = formatAnimeFolder(anime.folder, anime.root);

    if (!folder) throw new Error(`Anime folder "${anime.folder}" does not exist or does not contain video files.`);

    if (!excludeAssignedEpisodes) return folder.videoFiles;

    const assignedFiles = new Set(
        getEpisodes(eq(Episode.mediaId, anime.id))
            .map((episode) => episode.filename)
            .filter((filename): filename is string => !!filename),
    );

    return folder.videoFiles.filter((file) => !assignedFiles.has(file));
}

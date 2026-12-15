import { TvShow } from "../../database/schema";
import { FormattedTMDBImage, TMDBEpisode, TMDBEpisodeGroup, TMDBEpisodeGroupDetails, TMDBEpisodeGroups, TMDBSeason, TMDBSeasonDetails, TMDBTvShowDetails } from "../../types/tmdb";
import { readSafeCache } from "../cache-service";
import fs from "fs";
import path from "node:path";
import { getConfig } from "../config-service";
import { getTVShowInfo, getTvShowSeason, getTvShowEpisodeGroups as getTMDBTvShowEpisodeGroups, getTvShowEpisodeGroup as getTMDBTvShowEpisodeGroup, searchTvShows, pickBestMatch, getTvShowImages as getTMDBTvShowImages, formatTvShowImages } from "./tmdb-tv-service";
import { getTvShow, getTvShows as getTvShowsDB, saveTvShow, updateTvShow } from "../../database/services/tv-show-db-service";
import pLimit from "p-limit";
import { eq } from "drizzle-orm";
import { TvShowFolder } from "../../types/tv";
import { validators } from "../../actions/general";
import { SUBTITLE_EXTENSIONS, VIDEO_EXTENSIONS } from "../../utils/constants";
import { getImage } from "../../utils/common";
export async function getTvShows(update?: boolean): Promise<TvShow[]> {
    const TMDB_KEY = getConfig().tmdbApiKey;

    if (!TMDB_KEY) return getTvShowsDB();

    const tvShows = getTvShowsDB();
    if (tvShows.length === 0 || update) return getTvShowsFromFolder();
    return tvShows;
}

async function getTvShowsFromFolder(): Promise<TvShow[]> {
    const tvShowFolders = await getTvShowFolders();
    const limit = pLimit(5);

    await Promise.all(
        tvShowFolders.map((folder) =>
            limit(async () => {
                try { if (!getTvShow(eq(TvShow.folder, folder))) await addTvShow(folder); }
                catch (error) { console.error(`Failed to process tv show folder "${folder}":`, error); }
            }),
        ),
    );

    return getTvShowsDB();
}

async function getTvShowFolders(): Promise<string[]> {
    const TV_SHOWS_FOLDER = getConfig().tvShowsFolder;

    if (!TV_SHOWS_FOLDER) return [];

    const entries = await fs.promises.readdir(TV_SHOWS_FOLDER, { withFileTypes: true });

    return entries
        .filter((entry) => entry.isDirectory())
        .map((entry) => entry.name);
}

export function formatTvShowFolder(folder: string, root?: string | null): TvShowFolder | undefined {
    const TV_SHOWS_FOLDER = getConfig().tvShowsFolder;

    const folderPath = path.join(root || TV_SHOWS_FOLDER, folder);

    if (!validators["tv"](folderPath)) return undefined;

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
        root: root || TV_SHOWS_FOLDER,
        name: folder,
        videoFiles: videoFiles,
        subtitleFolder: subtitleFolder,
        subtitleFiles: subtitleFiles,
        torrentFiles: withExtension([".torrent"]),
    };
}

export async function getTvShowInfo(folderName?: string, tmdbId?: number): Promise<TMDBTvShowDetails | undefined> {
    let tvShowInfo = await readSafeCache<TMDBTvShowDetails>("tv", String(tmdbId));

    if (tmdbId && tvShowInfo && tvShowInfo.id !== tmdbId) tvShowInfo = undefined;

    if (!tvShowInfo) {
        if (tmdbId) {
            tvShowInfo = await getTVShowInfo(tmdbId);
        } else if (folderName) {
            const results = await searchTvShows(folderName);
            const pick = pickBestMatch(folderName, results);
            if (results.length > 0) tvShowInfo = await getTVShowInfo(pick!.id);
        }
    }

    return tvShowInfo;
}

export async function formatTvShowInfo(tvShowInfo?: TMDBTvShowDetails): Promise<Partial<TvShow>> {
    let poster = "";
    let backdrop = "";

    if (tvShowInfo?.poster_path) {
        try { poster = (await getImage(`https://image.tmdb.org/t/p/original${tvShowInfo.poster_path}`, "tv")); }
        catch (error) { console.warn("Failed to fetch TV show poster:", error); }
    }

    if (tvShowInfo?.backdrop_path) {
        try { backdrop = (await getImage(`https://image.tmdb.org/t/p/original${tvShowInfo.backdrop_path}`, "tv")); }
        catch (error) { console.warn("Failed to fetch TV show backdrop:", error); }
    }

    return {
        tmdbId: tvShowInfo?.id,
        title: tvShowInfo?.name,
        originalTitle: tvShowInfo?.original_name,
        originalLanguage: tvShowInfo?.original_language,
        tagline: tvShowInfo?.tagline,
        overview: tvShowInfo?.overview,
        releaseDate: tvShowInfo?.first_air_date,
        duration: tvShowInfo?.episode_run_time?.[0] || 0,
        poster,
        posterFilename: tvShowInfo?.poster_path,
        backdrop,
        backdropFilename: tvShowInfo?.backdrop_path,
        genres: JSON.stringify(tvShowInfo?.genres || []),
        countries: JSON.stringify(tvShowInfo?.origin_country || []),
        episodes: tvShowInfo?.number_of_episodes,
        seasons: tvShowInfo?.number_of_seasons,
    };
}

export async function addTvShow(folderPath?: string, tmdbId?: number): Promise<TvShow> {
    const TV_SHOWS_FOLDER = getConfig().tvShowsFolder;

    let root: string | undefined;
    let folderName: string | undefined;

    if (folderPath && path.isAbsolute(folderPath)) {
        root = path.dirname(folderPath);
        folderName = path.basename(folderPath);
    } else if (folderPath) {
        root = TV_SHOWS_FOLDER;
        folderName = folderPath;
    }

    let folder: TvShowFolder | undefined;

    if (folderPath) {
        folder = formatTvShowFolder(folderName!, root);
        if (!folder) throw new Error("Invalid TV show folder: it must exist and contain exactly one video file.");
    }

    if (!folder && !tmdbId) {
        throw new Error("A valid folder or a TMDB ID is required.");
    }

    const tvShowInfo = await getTvShowInfo(folder?.name || "", tmdbId);

    const tvShowData = await formatTvShowInfo(tvShowInfo);

    const sameTvShow = tvShowInfo?.id ? getTvShow(eq(TvShow.tmdbId, tvShowInfo.id)) : undefined;

    let newTvShow: TvShow | undefined;

    if (!folder) {
        if (sameTvShow) throw new Error("This TV show is already in your library.");
        newTvShow = saveTvShow(tvShowData);
    } else {
        const tvShowDataWithPath = { ...tvShowData, folder: folder.name, root: folder.root };
        if (sameTvShow && !sameTvShow.folder) {
            const updated = updateTvShow(sameTvShow.id, tvShowDataWithPath);
            if (updated) return updated;
        }

        newTvShow = saveTvShow(tvShowDataWithPath);
    }

    try {
        //await addTvShowsEpisodes(newTvShow);
    } catch (error) {
        console.error(`Failed to add episodes for anime "${newTvShow.title || newTvShow.folder}":`, error);
    }

    return newTvShow;
}


export async function getTvShowSeasons(tmdbId: number): Promise<TMDBSeason[]> {
    let info = await readSafeCache<TMDBTvShowDetails>("tv-shows", String(tmdbId));

    if (!info) info = await getTVShowInfo(tmdbId);

    return info.seasons;
}

export async function getTvShowEpisodes(tmdbId: number, seasonNumber: number): Promise<TMDBEpisode[]> {
    let season = await readSafeCache<TMDBSeasonDetails>("tv-shows-seasons", `${tmdbId}-${seasonNumber}`);

    if (!season) season = await getTvShowSeason(tmdbId, seasonNumber);

    return season.episodes;
}

export async function getTvShowEpisodeGroups(tmdbId: number): Promise<TMDBEpisodeGroup[]> {
    let groups = await readSafeCache<TMDBEpisodeGroups>("tv-shows-episode-groups", String(tmdbId));

    if (!groups) groups = await getTMDBTvShowEpisodeGroups(tmdbId);

    return groups.results;
}

export async function getTvShowEpisodeGroup(groupId: number): Promise<TMDBEpisodeGroupDetails> {
    let group = await readSafeCache<TMDBEpisodeGroupDetails>("tv-shows-episode-group", String(groupId));

    if (!group) group = await getTMDBTvShowEpisodeGroup(groupId);

    return group;
}


export async function getTvShowImages(tmdbId: number, type: string): Promise<FormattedTMDBImage[]> {
    const images = await getTMDBTvShowImages(tmdbId);
    return formatTvShowImages(images[`${type}s` as keyof typeof images], type as "poster" | "backdrop");
}
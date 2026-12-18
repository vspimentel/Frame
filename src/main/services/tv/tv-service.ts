import { Activity, Episode, EpisodeGroup, NewEpisode, Review, TvShow, TvShowUnlisted } from "../../database/schema";
import { FormattedTMDBImage, TMDBEpisode, TMDBEpisodeGroup, TMDBEpisodeGroupDetails, TMDBEpisodeGroups, TMDBImages, TMDBReviews, TMDBSeason, TMDBSeasonDetails, TMDBSimilarTvShows, TMDBTvShowCredits, TMDBTvShowDetails, TMDBTvShowResult } from "../../types/tmdb";
import { readSafeCache } from "../cache-service";
import fs from "fs";
import path from "node:path";
import { getConfig } from "../config-service";
import { getTVShowInfo, getTvShowSeason, getTvShowEpisodeGroups as getTMDBTvShowEpisodeGroups, getTvShowEpisodeGroup as getTMDBTvShowEpisodeGroup, searchTvShows, pickBestMatch, getTvShowImages as getTMDBTvShowImages, formatTvShowImages, getTvShowReviews, getTvShowCredits, getSimilarTvShows } from "./tmdb-tv-service";
import { getTvShow, getTvShows as getTvShowsDB, saveTvShow, updateTvShow } from "../../database/services/tv-show-db-service";
import pLimit from "p-limit";
import { eq } from "drizzle-orm";
import { TvShowDetails, TvShowFolder } from "../../types/tv";
import { validators } from "../../actions/general";
import { SUBTITLE_EXTENSIONS, VIDEO_EXTENSIONS } from "../../utils/constants";
import { getImage, mostFrequent, safeParse } from "../../utils/common";
import { getReview, getReviewsForMedia, updateReview } from "../../database/services/review-db-service";
import { getEpisodeGroups, saveEpisodeGroup } from "../../database/services/episode-group-db-service";
import { getEpisodes, saveEpisodes, updateEpisodes } from "../../database/services/episode-db-service";
import { getVideoMetadata } from "../metadata-service";
import { SubtitleFile } from "../../types/common";
import { EpisodeFileIndex } from "../../types/episodes";
import { buildEpisodeFileIndex, findEpisodeFile, findSubtitleFiles } from "./episode-service";
import { getActivities, updateActivity } from "../../database/services/activity-db-service";
import { deleteTvShowUnlisted, getTvShowUnlisted } from "../../database/services/tv-show-unlisted-db-service";
export async function getTvShows(update?: boolean): Promise<TvShow[]> {
    const TMDB_KEY = getConfig().tmdbApiKey;

    if (!TMDB_KEY) return getTvShowsDB();

    const tvShows = getTvShowsDB();
    if (tvShows.length === 0 || update) return getTvShowsFromFolder();
    return tvShows;
}

export async function getTvShowDetails(id: number): Promise<TvShowDetails | undefined> {
    const tvShow = getTvShow(eq(TvShow.id, id));

    if (!tvShow) return undefined;

    const myReviews = getReviewsForMedia(id, tvShow.tmdbId || tvShow.id);
    const episodeGroups = getEpisodeGroups(eq(EpisodeGroup.mediaId, id));

    if (!tvShow.tmdbId) return {
        tvShow,
        myReviews,
        episodeGroups,
    }

    const tmdbId = tvShow.tmdbId;

    const [reviews, galleryImages, credits, similarResults] = await Promise.all([
        (await readSafeCache<TMDBReviews>("tv-show-reviews", String(tmdbId))) ?? await getTvShowReviews(tmdbId),
        (await readSafeCache<TMDBImages>("tv-show-images", String(tmdbId))) ?? await getTMDBTvShowImages(tmdbId),
        (await readSafeCache<TMDBTvShowCredits>("tv-show-credits", String(tmdbId))) ?? await getTvShowCredits(tmdbId),
        (await readSafeCache<TMDBSimilarTvShows>("tv-show-similar", String(tmdbId))) ?? await getSimilarTvShows(tmdbId),
    ]);

    const formattedGalleryImages = formatTvShowImages(galleryImages.backdrops ?? [], "backdrop");

    const gallery: FormattedTMDBImage[] = formattedGalleryImages.filter((image) => image.language === null);

    const cast = [...(credits?.cast ?? [])]
        .map((member) => ({
            ...member,
            character: member.roles.sort((a, b) => b.episode_count - a.episode_count)[0]?.character || "",
        }))
        .filter((member) => member.total_episode_count > (tvShow.episodes! * 0.5))
        .sort((a, b) => a.order - b.order);

    const importantRoles = ["Writer", "Producer", "Executive Producer", "Screenplay"];
    const crew = [...(credits?.crew ?? [])]
        .map((member) => ({
            ...member,
            job: member.jobs.sort((a, b) => b.episode_count - a.episode_count)[0]?.job || "",
        }))
        .filter((member) => member.total_episode_count > (tvShow.episodes! * 0.5))
        .sort((a, b) => {
            const aIsDirector = a.job === "Director";
            const bIsDirector = b.job === "Director";

            if (aIsDirector && bIsDirector) return a.name.localeCompare(b.name);

            if (aIsDirector) return -1;
            if (bIsDirector) return 1;

            const aImportant = importantRoles.includes(a.job);
            const bImportant = importantRoles.includes(b.job);

            if (aImportant && !bImportant) return -1;
            if (!aImportant && bImportant) return 1;

            if (a.popularity === b.popularity) return a.name.localeCompare(b.name);

            return b.popularity - a.popularity;
        });

    const similar: TMDBTvShowResult[] = (similarResults.results?.slice(0, 10) ?? []).map((result) => {
        const existingMovie = getTvShow(eq(TvShow.tmdbId, result.id));
        if (existingMovie) return { ...result, library_id: existingMovie.id };
        return result;
    });

    return {
        tvShow: tvShow,
        myReviews: myReviews,
        episodeGroups: episodeGroups,
        reviews: reviews.results,
        gallery: gallery,
        cast: cast,
        crew: crew,
        similar: similar,
    };
}

export async function getTvShowLEpisodes(tvShowId: number): Promise<Episode[]> {
    const tvShow = getTvShow(eq(TvShow.id, tvShowId));

    if (!tvShow) throw new Error(`TV Show with ID ${tvShowId} not found.`);

    let episodes = getEpisodes(eq(Episode.mediaId, tvShow.id));

    if (tvShow.folder && !tvShow.metadataRead) {
        episodes = await readTvShowEpisodesMetadata(tvShow, episodes);
    }

    return episodes;
}

export function chooseLanguage(available: string[], preferred: string[], originalLanguage?: string): string {
    for (let preferredLanguage of preferred) {
        if (preferredLanguage === "original") preferredLanguage = originalLanguage || "";
        const match = available.find((language) => language.split("-")[0] === preferredLanguage);
        if (match) return match;
    }
    return available[0] || "";
};


async function readTvShowEpisodesMetadata(tvShow: TvShow, episodes: Episode[]): Promise<Episode[]> {
    const preferredAudioLanguages = getConfig().animePreferences.audioLanguage || ["eng"];
    const preferredSubtitleLanguages = getConfig().animePreferences.subtitleLanguage || ["eng"];

    const updatedEpisodes: Partial<NewEpisode>[] = [];

    if (!tvShow.folder || !tvShow.root) throw new Error(`Cannot read metadata for TV show "${tvShow.title || tvShow.folder}" because it is missing folder or root path.`);

    const folder = path.join(tvShow.root, tvShow.folder);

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
            console.error(`Failed to read metadata for episode "${episode.title || episode.filename}" of TV show "${tvShow.title || tvShow.folder}":`, error);
        }
    }

    updateEpisodes(updatedEpisodes);

    const episodesWithMetadata = getEpisodes(eq(Episode.mediaId, tvShow.id));

    const audioLanguages = mostFrequent(episodesWithMetadata.map(ep => ep.audioLanguages || "[]"));
    const subtitleVideoLanguages = mostFrequent(episodesWithMetadata.map(ep => ep.subtitleLanguages || "[]"));
    const subtitleFileLanguages = mostFrequent(episodesWithMetadata.map(ep => ep.subtitleFiles || "[]"));

    const parsedAudio = safeParse<string[]>(audioLanguages, []);
    const parsedSubtitleVideo = safeParse<string[]>(subtitleVideoLanguages, []);
    const parsedSubtitleFile = safeParse<SubtitleFile[]>(subtitleFileLanguages, []);

    const subtitleLanguages = [...new Set([...parsedSubtitleVideo, ...parsedSubtitleFile.map(file => file.language)])];

    updateTvShow(tvShow.id, {
        selectedAudioLanguage: chooseLanguage(parsedAudio, preferredAudioLanguages, tvShow.originalLanguage || undefined),
        selectedSubtitleLanguage: chooseLanguage(subtitleLanguages, preferredSubtitleLanguages, tvShow.originalLanguage || undefined),
        metadataRead: 1,
    });


    return episodesWithMetadata;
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

export async function addTvShowEpisodes(tvShow: TvShow): Promise<void> {
    if (!tvShow.tmdbId) throw new Error(`Cannot add episodes for TV show "${tvShow.title || tvShow.folder}" because it is missing a TMDB ID.`);

    let folder: TvShowFolder | undefined;
    if (tvShow.folder && tvShow.root) folder = formatTvShowFolder(tvShow.folder, tvShow.root);

    let episodeIndex: EpisodeFileIndex | undefined;
    let subtitleIndex: EpisodeFileIndex | undefined;

    if (folder) {
        episodeIndex = buildEpisodeFileIndex(folder.videoFiles);
        subtitleIndex = buildEpisodeFileIndex(folder.subtitleFiles);
    }

    let tmdbEpisodes: TMDBEpisode[] = [];
    let seasons: EpisodeGroup[] = []

    for (let season = 1; season <= (tvShow.seasons || 0); season++) {
        try {
            const seasonGroup = saveEpisodeGroup({
                title: `Season ${season}`,
                mediaId: tvShow.id,
                type: "tv",
                number: season,
            });
            seasons.push(seasonGroup);
            const seasonEpisodes = (await getTvShowSeason(tvShow.tmdbId, season))?.episodes || [];
            tmdbEpisodes = tmdbEpisodes.concat(seasonEpisodes);
        }
        catch (error) {
            console.error("Error fetching TV show episodes:", error);
            throw new Error(`Failed to fetch episodes for TV show "${tvShow.title || tvShow.folder}" from TMDB`);
        }
    }

    let episodes: NewEpisode[] = await Promise.all(tmdbEpisodes.map(async (episode, index) => {
        let episodeFile: string | undefined;

        if (episodeIndex) episodeFile = findEpisodeFile(episodeIndex, episode.episode_number, episode.season_number)[0];

        let subtitleFiles: SubtitleFile[] = [];

        if (subtitleIndex && folder?.subtitleFolder) subtitleFiles = findSubtitleFiles(subtitleIndex, episode.episode_number, folder, episode.season_number);

        let thumbnail: string | undefined;

        if (episode.still_path) {
            try { thumbnail = (await getImage(`https://image.tmdb.org/t/p/w500${episode.still_path}`, "tv")); }
            catch (error) { console.warn("Failed to fetch TV show thumbnail:", error); }
        }

        return {
            mediaId: tvShow.id,
            type: "tv",
            filename: episodeFile,
            tmdbId: episode.id,
            subtitleFiles: JSON.stringify(subtitleFiles),
            title: episode.name,
            number: episode.episode_number,
            duration: episode.runtime,
            description: episode.overview,
            airDate: episode.air_date,
            thumbnail: thumbnail,
            groupId: seasons.find(season => season.number === episode.season_number)?.id,
        }
    }))

    try {
        saveEpisodes(episodes);
        if (folder?.subtitleFolder) updateTvShow(tvShow.id, { subtitleFolder: folder.subtitleFolder });
    } catch (error) {
        console.error("Error saving episodes:", error);
    }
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
        await addTvShowEpisodes(newTvShow);
    } catch (error) {
        console.error(`Failed to add episodes for TV show "${newTvShow.title || newTvShow.folder}":`, error);
    }

    if (newTvShow.tmdbId) await updateActivities(newTvShow);

    return newTvShow;
}

export async function updateActivities(tvShow: TvShow): Promise<void> {
    const activities = getActivities(eq(Activity.mediaApiId, tvShow.tmdbId!));
    if (activities.length > 0) {
        const movieUnlisted = getTvShowUnlisted(eq(TvShowUnlisted.id, activities[0].mediaId));

        if (movieUnlisted) deleteTvShowUnlisted(movieUnlisted.id);

        const sortedActivities = activities.sort(
            (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime(),
        );

        let latestReview: Review | undefined;

        for (const activity of sortedActivities) {
            updateActivity(activity.id, {
                mediaId: tvShow.id,
                mediaApiId: tvShow.tmdbId,
            });
            if (activity.reviewId) {
                const review = getReview(eq(Review.id, activity.reviewId));
                if (review) {
                    updateReview(review.id, { mediaId: tvShow.id });
                    latestReview = review;
                }
            }
        }

        if (latestReview) {
            updateTvShow(tvShow.id, { rating: latestReview.rating });
        }
    }
}

export async function getTvShowLocalFiles(tvShowId: number): Promise<string[]> {
    const tvShow = getTvShow(eq(TvShow.id, tvShowId));

    if (!tvShow) throw new Error(`TV show with ID ${tvShowId} not found.`);

    if (!tvShow.folder || !tvShow.root) throw new Error(`Cannot get local episode files for TV show "${tvShow.title || tvShow.folder}" because it is missing folder or root path.`);

    const folder = formatTvShowFolder(tvShow.folder, tvShow.root);

    if (!folder) throw new Error(`TV show folder "${tvShow.folder}" does not exist or does not contain video files.`);

    const assignedFiles = new Set(
        getEpisodes(eq(Episode.mediaId, tvShow.id))
            .map((episode) => episode.filename)
            .filter((filename): filename is string => !!filename),
    );

    return folder.videoFiles.filter((file) => !assignedFiles.has(file));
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
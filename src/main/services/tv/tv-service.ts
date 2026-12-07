import { TMDBEpisode, TMDBEpisodeGroup, TMDBEpisodeGroupDetails, TMDBEpisodeGroups, TMDBSeason, TMDBSeasonDetails, TMDBTvShowDetails } from "../../types/tmdb";
import { readSafeCache } from "../cache-service";
import { getTVShowInfo, getTvShowSeason, getTvShowEpisodeGroups as getTMDBTvShowEpisodeGroups, getTvShowEpisodeGroup as getTMDBTvShowEpisodeGroup } from "./tmdb-tv-service";

export async function getTvShowSeasons(tmdbId: number): Promise<TMDBSeason[]> {
    let info = await readSafeCache<TMDBTvShowDetails>("tv-shows", tmdbId.toString());

    if (!info) info = await getTVShowInfo(tmdbId, tmdbId.toString());

    return info.seasons;
}


export async function getTvShowEpisodes(tmdbId: number, seasonNumber: number): Promise<TMDBEpisode[]> {
    let season = await readSafeCache<TMDBSeasonDetails>("tv-shows-seasons", `${tmdbId}-${seasonNumber}`);

    if (!season) season = await getTvShowSeason(tmdbId, seasonNumber, `${tmdbId}-${seasonNumber}`);

    return season.episodes;
}

export async function getTvShowEpisodeGroups(tmdbId: number): Promise<TMDBEpisodeGroup[]> {
    let groups = await readSafeCache<TMDBEpisodeGroups>("tv-shows-episode-groups", tmdbId.toString());

    if (!groups) groups = await getTMDBTvShowEpisodeGroups(tmdbId, tmdbId.toString());

    return groups.results;
}

export async function getTvShowEpisodeGroup(groupId: number): Promise<TMDBEpisodeGroupDetails> {
    let group = await readSafeCache<TMDBEpisodeGroupDetails>("tv-shows-episode-group", groupId.toString());

    if (!group) group = await getTMDBTvShowEpisodeGroup(groupId, groupId.toString());

    return group;
}
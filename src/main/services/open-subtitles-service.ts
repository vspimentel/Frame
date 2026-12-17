import { eq } from "drizzle-orm";
import { getConfig } from "./config-service";
import { getMovie } from "../database/services/movie-db-service";
import { Episode, Movie } from "../database/schema";
import { getEpisode } from "../database/services/episode-db-service";
import { OpenSubtitlesDownloadResponse, OpenSubtitlesSearchResult, SubtitleDownloadResult } from "../types/open-subtitles";
import { getFileCache, writeFileCache } from "./cache-service";

export async function searchSubtitles(mediaId: number, type: string, language: string): Promise<OpenSubtitlesSearchResult> {
    const OPEN_SUBTITLES_API_KEY = getConfig().openSubtitlesApiKey;

    if (!OPEN_SUBTITLES_API_KEY) throw new Error("OpenSubtitles API key is not set in the configuration.");

    const url = new URL("https://api.opensubtitles.com/api/v1/subtitles");

    const media = type === "movie" ? getMovie(eq(Movie.id, mediaId)) : getEpisode(eq(Episode.id, mediaId));

    if (!media || !media.tmdbId || !media.ohash) return { total_pages: 0, total_count: 0, page: 1, data: [] };

    url.searchParams.append("tmdb_id", String(media.tmdbId));
    url.searchParams.append("languages", language);
    url.searchParams.append("moviehash", media.ohash);

    const response = await fetch(url, {
        headers: {
            "Api-Key": OPEN_SUBTITLES_API_KEY,
            "Accept": "application/json",
            "Content-Type": "application/json",
        },
    });

    if (!response.ok) throw new Error(`OpenSubtitles request failed (${response.status} ${response.statusText})`);

    const results: OpenSubtitlesSearchResult = await response.json();

    return results;
}

export async function getSubtitleFile(fileId: number): Promise<SubtitleDownloadResult> {
    const OPEN_SUBTITLES_API_KEY = getConfig().openSubtitlesApiKey;

    if (!OPEN_SUBTITLES_API_KEY) throw new Error("OpenSubtitles API key is not set in the configuration.");

    let filename = await getFileCache("subtitles", `${fileId}.srt`);

    if (filename) {
        return {
            filename,
            reset: null,
        };
    }

    const response = await fetch(
        "https://api.opensubtitles.com/api/v1/download",
        {
            method: "POST",
            headers: {
                "Api-Key": OPEN_SUBTITLES_API_KEY,
                "Accept": "application/json",
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                file_id: fileId,
                sub_format: "srt",
                file_name: `${fileId}.srt`,
            }),
        }
    );

    const data: OpenSubtitlesDownloadResponse = await response.json();

    if (response.status === 406) {
        return {
            filename: null,
            reset: data.reset_time,
        };
    }

    if (!response.ok) throw new Error(`Download link request failed (${response.status} ${response.statusText})`);

    const subtitleData = await fetch(data.link);

    if (!subtitleData.ok) throw new Error(`Subtitle file download failed (${subtitleData.status} ${subtitleData.statusText})`);

    try {
        const filename = await writeFileCache("subtitles", `${fileId}.srt`, await subtitleData.arrayBuffer());
        return {
            filename,
            reset: null,
        };
    } catch (error) {
        throw new Error(`Failed to save subtitle file: ${error}`);
    }
}
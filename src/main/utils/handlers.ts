import { and, eq, type SQL } from "drizzle-orm";
import { Movie } from "../database/schema/movie";
import { MovieUnlisted } from "../database/schema/movies-unlisted";
import { getMovie, updateMovie } from "../database/services/movie-db-service";
import { deleteMovieUnlisted, getMovieUnlisted, saveMovieUnlisted } from "../database/services/movie-unlisted-db-service";
import { getReviewsForMedia } from "../database/services/review-db-service";

type ResolvedMovie =
    | { source: "listed"; media: Movie }
    | { source: "unlisted"; media: MovieUnlisted };

function resolveMovie(mediaId: number, mediaApiId: number | null): ResolvedMovie | undefined {
    const listed = getMovie(and(
        eq(Movie.id, mediaId),
        mediaApiId ? eq(Movie.tmbdId, mediaApiId) : undefined
    ));

    if (listed) return { source: "listed", media: listed };

    const unlisted = getMovieUnlisted(and(
        eq(MovieUnlisted.id, mediaId),
        mediaApiId ? eq(MovieUnlisted.tmbdId, mediaApiId) : undefined
    ));

    if (unlisted) return { source: "unlisted", media: unlisted };

    return undefined;
}

function findOrCreateMovie(tmdbId: number, title: string, poster_path?: string | null): ResolvedMovie {
    const listed = getMovie(eq(Movie.tmbdId, tmdbId));
    if (listed) return { source: "listed", media: listed };

    const unlisted = getMovieUnlisted(eq(MovieUnlisted.tmbdId, tmdbId));
    if (unlisted) return { source: "unlisted", media: unlisted };

    return {
        source: "unlisted",
        media: saveMovieUnlisted({
            tmbdId: tmdbId,
            title: title,
            poster: poster_path,
        }),
    };
}

function findMovie(where: (table: typeof Movie | typeof MovieUnlisted) => SQL | undefined) {
    const movie = getMovie(where(Movie));
    if (!movie) return getMovieUnlisted(where(MovieUnlisted));
    return movie;
}

function onReviewSavedMovie(mediaId: number, mediaApiId: number | null, rating: number | null) {
    const r = resolveMovie(mediaId, mediaApiId);
    if (r?.source === "listed") updateMovie(r.media.id, { rating });
}

function onReviewDeletedMovie(mediaId: number, mediaApiId: number | null) {
    const r = resolveMovie(mediaId, mediaApiId);
    if (r?.source === "listed") {
        const reviews = getReviewsForMedia(mediaId, mediaApiId);
        if (reviews.length === 0) {
            updateMovie(r.media.id, { rating: null })
        } else {
            updateMovie(r.media.id, { rating: reviews[0].rating || null })
        }
    };
}

function onActivityDeletedMovie(mediaId: number, mediaApiId: number | null) {
    const r = resolveMovie(mediaId, mediaApiId);
    if (!r) return;
    if (r.source === "listed") {
        const reviews = getReviewsForMedia(mediaId, mediaApiId);
        if (reviews.length === 0) {
            updateMovie(r.media.id, { rating: null })
        } else {
            updateMovie(r.media.id, { rating: reviews[0].rating || null })
        }
    } else {
        deleteMovieUnlisted(r.media.id);
    }
}

export const mediaHandlers = {
    movie: {
        find: findMovie,
        resolve: resolveMovie,
        findOrCreate: findOrCreateMovie,
        onReviewSaved: onReviewSavedMovie,
        onReviewDeleted: onReviewDeletedMovie,
        onActivityDeleted: onActivityDeletedMovie,
    },
} as const;
import { and, eq, type SQL } from "drizzle-orm";
import { Movie } from "../database/schema/movie";
import { MovieUnlisted } from "../database/schema/movies-unlisted";
import { getMovie, updateMovie as updateMovieDB } from "../database/services/movie-db-service";
import { deleteMovieUnlisted, getMovieUnlisted, saveMovieUnlisted } from "../database/services/movie-unlisted-db-service";
import { getReviewsForMedia } from "../database/services/review-db-service";
import { Anime } from "../database/schema/anime";
import { getAnime, updateAnime as updateAnimeDB } from "../database/services/anime-db-service";
import { deleteAnimeUnlisted, getAnimeUnlisted, saveAnimeUnlisted } from "../database/services/anime-unlisted-db-service";
import { AnimeUnlisted } from "../database/schema/anime-unlisted";
import { TvShow } from "../database/schema/tv-show";
import { getTvShow, updateTvShow as updateTvShowDB } from "../database/services/tv-show-db-service";
import { TvShowUnlisted } from "../database/schema/tv-show-unlisted";
import { deleteTvShowUnlisted, getTvShowUnlisted, saveTvShowUnlisted } from "../database/services/tv-show-unlisted-db-service";
import { Game, GameUnlisted } from "../database/schema";
import { getGame, updateGame as updateGameDB } from "../database/services/game-db-service";
import { deleteGameUnlisted, getGameUnlisted, saveGameUnlisted } from "../database/services/game-unlisted-db-service";

type ResolvedMovie =
    | { source: "listed"; media: Movie }
    | { source: "unlisted"; media: MovieUnlisted };

type ResolvedAnime =
    | { source: "listed"; media: Anime }
    | { source: "unlisted"; media: AnimeUnlisted };

type ResolvedTvShow =
    | { source: "listed"; media: TvShow }
    | { source: "unlisted"; media: TvShowUnlisted };

type ResolvedGame =
    | { source: "listed"; media: Game }
    | { source: "unlisted"; media: GameUnlisted };

function resolveMovie(mediaId: number, mediaApiId: number | null): ResolvedMovie | undefined {
    const listed = getMovie(and(
        eq(Movie.id, mediaId),
        mediaApiId !== mediaId ? eq(Movie.tmdbId, mediaApiId!) : undefined
    ));

    if (listed) return { source: "listed", media: listed };

    const unlisted = getMovieUnlisted(and(
        eq(MovieUnlisted.id, mediaId),
        mediaApiId ? eq(MovieUnlisted.tmdbId, mediaApiId) : undefined
    ));

    if (unlisted) return { source: "unlisted", media: unlisted };

    return undefined;
}

function findOrCreateMovie(tmdbId: number, title: string, poster_path?: string | null): ResolvedMovie {
    const listed = getMovie(eq(Movie.tmdbId, tmdbId));
    if (listed) return { source: "listed", media: listed };

    const unlisted = getMovieUnlisted(eq(MovieUnlisted.tmdbId, tmdbId));
    if (unlisted) return { source: "unlisted", media: unlisted };

    return {
        source: "unlisted",
        media: saveMovieUnlisted({
            tmdbId: tmdbId,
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

function updateMovie(mediaId: number, data: Partial<Movie>) {
    updateMovieDB(mediaId, data);
}

function onReviewSavedMovie(mediaId: number, mediaApiId: number | null, rating: number | null) {
    const r = resolveMovie(mediaId, mediaApiId);
    if (r?.source === "listed") updateMovieDB(r.media.id, { rating });
}

function onReviewDeletedMovie(mediaId: number, mediaApiId: number | null) {
    const r = resolveMovie(mediaId, mediaApiId);
    if (r?.source === "listed") {
        const reviews = getReviewsForMedia(mediaId, mediaApiId);
        if (reviews.length === 0) {
            updateMovieDB(r.media.id, { rating: null })
        } else {
            updateMovieDB(r.media.id, { rating: reviews[0].rating || null })
        }
    };
}

function onActivityDeletedMovie(mediaId: number, mediaApiId: number | null) {
    const r = resolveMovie(mediaId, mediaApiId);
    if (!r) return;
    if (r.source === "listed") {
        const reviews = getReviewsForMedia(mediaId, mediaApiId);
        if (reviews.length === 0) {
            updateMovieDB(r.media.id, { rating: null })
        } else {
            updateMovieDB(r.media.id, { rating: reviews[0].rating || null })
        }
    } else {
        deleteMovieUnlisted(r.media.id);
    }
}

function resolveAnime(mediaId: number, mediaApiId: number | null): ResolvedAnime | undefined {
    const listed = getAnime(and(
        eq(Anime.id, mediaId),
        mediaApiId !== mediaId ? eq(Anime.anilistId, mediaApiId!) : undefined
    ));

    if (listed) return { source: "listed", media: listed };

    const unlisted = getAnimeUnlisted(and(
        eq(AnimeUnlisted.id, mediaId),
        mediaApiId ? eq(AnimeUnlisted.anilistId, mediaApiId) : undefined
    ));

    if (unlisted) return { source: "unlisted", media: unlisted };

    return undefined;
}

function findOrCreateAnime(anilistId: number, title: string, poster_path?: string | null): ResolvedAnime {
    const listed = getAnime(eq(Anime.anilistId, anilistId));
    if (listed) return { source: "listed", media: listed };


    const unlisted = getAnimeUnlisted(eq(AnimeUnlisted.anilistId, anilistId));
    if (unlisted) return { source: "unlisted", media: unlisted };

    return {
        source: "unlisted",
        media: saveAnimeUnlisted({
            anilistId: anilistId,
            title: title,
            poster: poster_path,
        }),
    };
}

function findAnime(where: (table: typeof Anime | typeof AnimeUnlisted) => SQL | undefined) {
    const anime = getAnime(where(Anime));
    if (!anime) return getAnimeUnlisted(where(AnimeUnlisted));
    return anime;
}

function updateAnime(mediaId: number, data: Partial<Anime>) {
    updateAnimeDB(mediaId, data);
}

function onReviewSavedAnime(mediaId: number, mediaApiId: number | null, rating: number | null) {
    const r = resolveAnime(mediaId, mediaApiId);
    if (r?.source === "listed") updateAnimeDB(r.media.id, { rating });
}

function onReviewDeletedAnime(mediaId: number, mediaApiId: number | null) {
    const r = resolveAnime(mediaId, mediaApiId);
    if (r?.source === "listed") {
        const reviews = getReviewsForMedia(mediaId, mediaApiId);
        if (reviews.length === 0) {
            updateAnimeDB(r.media.id, { rating: null })
        } else {
            updateAnimeDB(r.media.id, { rating: reviews[0].rating || null })
        }
    };
}

function onActivityDeletedAnime(mediaId: number, mediaApiId: number | null) {
    const r = resolveAnime(mediaId, mediaApiId);
    if (!r) return;
    if (r.source === "listed") {
        const reviews = getReviewsForMedia(mediaId, mediaApiId);
        if (reviews.length === 0) {
            updateAnimeDB(r.media.id, { rating: null })
        } else {
            updateAnimeDB(r.media.id, { rating: reviews[0].rating || null })
        }
    } else {
        deleteAnimeUnlisted(r.media.id);
    }
}

function resolveTvShow(mediaId: number, mediaApiId: number | null): ResolvedTvShow | undefined {
    const listed = getTvShow(and(
        eq(TvShow.id, mediaId),
        mediaApiId !== mediaId ? eq(TvShow.tmdbId, mediaApiId!) : undefined
    ));

    if (listed) return { source: "listed", media: listed };

    const unlisted = getTvShowUnlisted(and(
        eq(TvShowUnlisted.id, mediaId),
        mediaApiId ? eq(TvShowUnlisted.tmdbId, mediaApiId) : undefined
    ));

    if (unlisted) return { source: "unlisted", media: unlisted };

    return undefined;
}

function findOrCreateTvShow(tmdbId: number, title: string, poster_path?: string | null): ResolvedTvShow {
    const listed = getTvShow(eq(TvShow.tmdbId, tmdbId));
    if (listed) return { source: "listed", media: listed };


    const unlisted = getTvShowUnlisted(eq(TvShowUnlisted.tmdbId, tmdbId));
    if (unlisted) return { source: "unlisted", media: unlisted };

    return {
        source: "unlisted",
        media: saveTvShowUnlisted({
            tmdbId: tmdbId,
            title: title,
            poster: poster_path,
        }),
    };
}

function findTvShow(where: (table: typeof TvShow | typeof TvShowUnlisted) => SQL | undefined) {
    const tvShow = getTvShow(where(TvShow));
    if (!tvShow) return getTvShowUnlisted(where(TvShowUnlisted));
    return tvShow;
}

function updateTvShow(mediaId: number, data: Partial<TvShow>) {
    updateTvShowDB(mediaId, data);
}

function onReviewSavedTvShow(mediaId: number, mediaApiId: number | null, rating: number | null) {
    const r = resolveTvShow(mediaId, mediaApiId);
    if (r?.source === "listed") updateTvShowDB(r.media.id, { rating });
}

function onReviewDeletedTvShow(mediaId: number, mediaApiId: number | null) {
    const r = resolveTvShow(mediaId, mediaApiId);
    if (r?.source === "listed") {
        const reviews = getReviewsForMedia(mediaId, mediaApiId);
        if (reviews.length === 0) {
            updateTvShowDB(r.media.id, { rating: null })
        } else {
            updateTvShowDB(r.media.id, { rating: reviews[0].rating || null })
        }
    };
}

function onActivityDeletedTvShow(mediaId: number, mediaApiId: number | null) {
    const r = resolveTvShow(mediaId, mediaApiId);
    if (!r) return;
    if (r.source === "listed") {
        const reviews = getReviewsForMedia(mediaId, mediaApiId);
        if (reviews.length === 0) {
            updateTvShowDB(r.media.id, { rating: null })
        } else {
            updateTvShowDB(r.media.id, { rating: reviews[0].rating || null })
        }
    } else {
        deleteTvShowUnlisted(r.media.id);
    }
}






function resolveGame(mediaId: number, mediaApiId: number | null): ResolvedGame | undefined {
    const listed = getGame(and(
        eq(Game.id, mediaId),
        mediaApiId !== mediaId ? eq(Game.igdbId, mediaApiId!) : undefined
    ));

    if (listed) return { source: "listed", media: listed };

    const unlisted = getGameUnlisted(and(
        eq(GameUnlisted.id, mediaId),
        mediaApiId ? eq(GameUnlisted.igdbId, mediaApiId) : undefined
    ));

    if (unlisted) return { source: "unlisted", media: unlisted };

    return undefined;
}

function findOrCreateGame(igdbId: number, title: string, poster_path?: string | null): ResolvedGame {
    const listed = getGame(eq(Game.igdbId, igdbId));
    if (listed) return { source: "listed", media: listed };


    const unlisted = getGameUnlisted(eq(GameUnlisted.igdbId, igdbId));
    if (unlisted) return { source: "unlisted", media: unlisted };

    return {
        source: "unlisted",
        media: saveGameUnlisted({
            igdbId: igdbId,
            title: title,
            poster: poster_path,
        }),
    };
}

function findGame(where: (table: typeof Game | typeof GameUnlisted) => SQL | undefined) {
    const game = getGame(where(Game));
    if (!game) return getGameUnlisted(where(GameUnlisted));
    return game;
}

function updateGame(mediaId: number, data: Partial<Game>) {
    updateGameDB(mediaId, data);
}

function onReviewSavedGame(mediaId: number, mediaApiId: number | null, rating: number | null) {
    const r = resolveGame(mediaId, mediaApiId);
    if (r?.source === "listed") updateGameDB(r.media.id, { rating });
}

function onReviewDeletedGame(mediaId: number, mediaApiId: number | null) {
    const r = resolveGame(mediaId, mediaApiId);
    if (r?.source === "listed") {
        const reviews = getReviewsForMedia(mediaId, mediaApiId);
        if (reviews.length === 0) {
            updateGameDB(r.media.id, { rating: null })
        } else {
            updateGameDB(r.media.id, { rating: reviews[0].rating || null })
        }
    };
}

function onActivityDeletedGame(mediaId: number, mediaApiId: number | null) {
    const r = resolveGame(mediaId, mediaApiId);
    if (!r) return;
    if (r.source === "listed") {
        const reviews = getReviewsForMedia(mediaId, mediaApiId);
        if (reviews.length === 0) {
            updateGameDB(r.media.id, { rating: null })
        } else {
            updateGameDB(r.media.id, { rating: reviews[0].rating || null })
        }
    } else {
        deleteGameUnlisted(r.media.id);
    }
}

export const mediaHandlers = {
    movie: {
        find: findMovie,
        resolve: resolveMovie,
        update: updateMovie,
        findOrCreate: findOrCreateMovie,
        onReviewSaved: onReviewSavedMovie,
        onReviewDeleted: onReviewDeletedMovie,
        onActivityDeleted: onActivityDeletedMovie,
    },
    anime: {
        find: findAnime,
        resolve: resolveAnime,
        update: updateAnime,
        findOrCreate: findOrCreateAnime,
        onReviewSaved: onReviewSavedAnime,
        onReviewDeleted: onReviewDeletedAnime,
        onActivityDeleted: onActivityDeletedAnime,
    },
    tv: {
        find: findTvShow,
        resolve: resolveTvShow,
        update: updateTvShow,
        findOrCreate: findOrCreateTvShow,
        onReviewSaved: onReviewSavedTvShow,
        onReviewDeleted: onReviewDeletedTvShow,
        onActivityDeleted: onActivityDeletedTvShow,
    },
    game: {
        find: findGame,
        resolve: resolveGame,
        update: updateGame,
        findOrCreate: findOrCreateGame,
        onReviewSaved: onReviewSavedGame,
        onReviewDeleted: onReviewDeletedGame,
        onActivityDeleted: onActivityDeletedGame,
    }
} as const;

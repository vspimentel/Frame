import { Review } from "#types/history";
import { Movie } from "#types/movies";
import { Episode } from "../database/schema/episodes";
import { TMDBCastMember, TMDBCredits, TMDBImage, TMDBMovieResult, TMDBReviews } from "./tmdb";

export type MovieFolder = {
  path: string;
  root: string;
  name: string;
  videoFile: string;
  videoFiles: string[];
  subtitleFiles: string[];
  torrentFiles: string[];
};

export type MovieResolution = {
  tag: string;
  width: number;
  height: number;
}

export type MovieDetails = {
  movie: Movie;
  myReviews: Review[];
  extras: Episode[];
  episodeGroups: EpisodeGroup[];
  reviews?: TMDBReview[];
  gallery?: MovieImage[];
  cast?: TMDBCastMember[];
  crew?: TMDBCrewMember[];
  similar?: TMDBMovieResult[];
}

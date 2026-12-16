import { Review } from "#types/history";
import { Movie } from "#types/movies";
import { EpisodeGroup } from "../database/schema";
import { Episode } from "../database/schema/episodes";
import { FormattedTMDBImage, TMDBImage, TMDBMovieCastMember, TMDBMovieCrewMember, TMDBMovieResult, TMDBReview, TMDBReviews } from "./tmdb";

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
  gallery?: FormattedTMDBImage[];
  cast?: TMDBMovieCastMember[];
  crew?: TMDBMovieCrewMember[];
  similar?: TMDBMovieResult[];
}

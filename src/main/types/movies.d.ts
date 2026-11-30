import { Review } from "#types/history";
import { Movie } from "#types/movies";
import { TMDBCastMember, TMDBCredits, TMDBImage, TMDBReviews } from "./tmdb";

export type MovieFolder = {
  path: string;
  root: string;
  name: string;
  videoFile: string;
  subtitlesFiles: string[];
  torrentFiles: string[];
};

export type MovieImage = {
  file: string;
  language: string | null;
  width: number;
  height: number;
  type: "poster" | "backdrop" | "logo";
}

export type MovieResolution = {
  tag: string;
  width: number;
  height: number;
}

export type MovieDetails = {
  movie: Movie;
  myReviews: Review[];
  reviews?: TMDBReview[];
  gallery?: MovieImage[];
  cast?: TMDBCastMember[];
  crew?: TMDBCrewMember[];
  similar?: TMDBResult[];
}
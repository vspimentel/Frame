export type Movie = {
  id: number;
  folder: string | null;
  root: string | null;
  videoFile: string | null;
  subtitleFiles: string | null;
  sources: string | null;
  filesize: number | null;
  resolution: string | null;
  videoCodec: string | null;
  audioCodecs: string | null;
  audioLanguages: string | null;
  subtitleLanguages: string | null;
  selectedAudioLanguage: string | null;
  selectedSubtitleLanguage: string | null;
  lastPlaytime: number | null;
  lastWatched: string | null;
  ohash: string | null;
  rating: number | null;
  tmdbId: number | null;
  title: string | null;
  originalTitle: string | null;
  originalLanguage: string | null;
  tagline: string | null;
  overview: string | null;
  releaseDate: string | null;
  duration: number | null;
  poster: string | null;
  posterFilename: string | null;
  backdrop: string | null;
  backdropFilename: string | null;
  genres: string | null;
  thumbnail: string | null;
  countries: string | null;
};

export type MovieUnlisted = {
  id: number;
  title: string | null;
  tmdbId: number | null;
  poster: string | null;
}

export type Genre = {
  id: number;
  name: string;
}

export type MovieListPreferences = {
  layout: string,
  sortBy: string,
  sortDirection: string,
  query: string,
  yearRange: [number, number],
  country: string,
  genre: string,
  resolution: string
}

export type MovieExtra = {
  id: number;
  mediaId: number;
  type: string,
  filename: string | null,
  lastPlaytime: number | null,
  lastWatched: string | null,
  number: number | null,
  title: string | null,
  duration: number | null,
  thumbnail: string | null,
}
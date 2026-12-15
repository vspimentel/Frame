export type TMDBMovieDetails = {
    id: number;
    title: string;
    runtime: number;
    poster_path: string | null;
    backdrop_path: string | null;
    overview: string;
    release_date: string;
    original_title: string;
    tagline: string | null;
    vote_average: number;
    vote_count: number;
    origin_country: string[];
    original_language: string;
    genres: TMDBGenre[];
}

export type TMDBTvShowDetails = {
    id: number;
    name: string;
    original_name?: string;
    original_language?: string;
    overview?: string;
    tagline?: string;
    first_air_date?: string;
    episode_run_time?: number[];
    poster_path?: string | null;
    backdrop_path?: string | null;
    vote_average?: number;
    origin_country?: string[];
    number_of_episodes?: number;
    number_of_seasons?: number;
    genres?: TMDBGenre[];
    seasons: TMDBSeason[];
}

export type TMDBSeason = {
    id: number;
    air_date: string;
    overview: string;
    episode_count: number;
    name: string;
    season_number: number;
}

export type TMDBGenre = {
    id: number;
    name: string;
}

export type TMDBMovieSearch = {
    results: TMDBMovieResult[];
}

export type TMDBMovieResult = {
    id: number;
    title: string;
    release_date: string;
    poster_path: string | null;
    backdrop_path: string | null;
    overview: string;
    original_language: string;
    library_id: number;
}

export type TMDBTvShowSearch = {
    results: TMDBTvShowResult[];
}

export type TMDBTvShowResult = {
    id: number;
    name: string;
    first_air_date: string;
    poster_path: string | null;
    backdrop_path: string | null;
    overview: string;
    original_language: string;
    in_library?: boolean;
    library_id?: number;
}

export type TMDBMultiSearch = {
    results: TMDBMultiResult[];
}

export type TMDBMultiResult = {
    id: number;
    title?: string;
    name?: string;
    media_type: string;
    original_title: string;
    release_date: string;
    poster_path: string | null;
    overview: string;
}

export type TMDBImages = {
    backdrops: TMDBImage[];
    logos: TMDBImage[];
    posters: TMDBImage[];
}

export type TMDBImage = {
    file_path: string;
    iso_639_1: string | null;
    width: number;
    height: number;
}

export type FormattedTMDBImage = {
    file: string;
    language: string | null;
    width: number;
    height: number;
    type: "poster" | "backdrop" | "logo";
}

export type TMDBReviews = {
    id: number;
    page: number;
    results: TMDBReview[];
}

export type TMDBAuthorDetails = {
    name: string;
    username: string;
    avatar_path: string | null;
    rating: number | null;
}
export type TMDBReview = {
    id: string;
    author_details: TMDBAuthorDetails;
    content: string;
}

export type TMDBCastMember = {
    id: number;
    name: string;
    character: string;
    profile_path: string | null;
    order: number;
}

export type TMDBCrewMember = {
    id: number;
    name: string;
    popularity: number;
    profile_path: string | null;
    job: string;
}

export type TMDBCredits = {
    id: number;
    cast: TMDBCastMember[];
    crew: TMDBCrewMember[];
}

export type TMDBSimilarMovies = {
    page: number;
    results: TMDBResult[];
}

export type TMDBTrendingMovies = {
    page: number;
    results: TMDBResult[];
}

export type TMDBExternalSearch = Record<string, (TMDBMovieResult | TMDBTvShowResult)[]>;

export type TMDBEpisode = {
    id: number;
    air_date: string;
    name: string;
    overview: string;
    episode_number: number;
    season_number: number;
    runtime: number;
    still_path: string | null;
}
export type TMDBSeasonDetails = {
    _id: string;
    episodes: TMDBEpisode[];
}

export type TMDBEpisodeGroups = {
    results: TMDBEpisodeGroup[];

}

export type TMDBEpisodeGroup = {
    id: number;
    description: string;
    episode_count: number;
    group_count: number;
    name: string;
}

export type TMDBEpisodeGroupDetails = {
    groups: TMDBGroup[];
}

export type TMDBGroup = {
    name: string;
    order: number;
    episodes: TMDBEpisode[];
}

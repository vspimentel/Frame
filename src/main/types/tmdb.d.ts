export type TMDBMovieDetails = {
    id: number;
    title: string;
    runtime: number;
    poster_path?: string;
    backdrop_path?: string;
    overview: string;
    release_date: string;
    original_title: string;
    tagline?: string;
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
    poster_path?: string;
    backdrop_path?: string;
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
    poster_path?: string;
    backdrop_path?: string;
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
    poster_path?: string;
    backdrop_path?: string;
    overview: string;
    original_language: string;
    library_id: number;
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
    poster_path?: string;
    overview: string;
}

export type TMDBImages = {
    backdrops: TMDBImage[];
    logos: TMDBImage[];
    posters: TMDBImage[];
}

export type TMDBImage = {
    file_path: string;
    iso_639_1?: string;
    width: number;
    height: number;
}

export type FormattedTMDBImage = {
    file: string;
    language?: string;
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
    avatar_path?: string;
    rating?: number;
}
export type TMDBReview = {
    id: string;
    author_details: TMDBAuthorDetails;
    content: string;
}

export type TMDBMovieCastMember = {
    id: number;
    name: string;
    character: string;
    profile_path?: string;
    order: number;
}

export type TMDBMovieCrewMember = {
    id: number;
    name: string;
    popularity: number;
    profile_path?: string;
    job: string;
}

export type TMDBMovieCredits = {
    id: number;
    cast: TMDBMovieCastMember[];
    crew: TMDBMovieCrewMember[];
}

export type TMDBTvShowCastMember = {
    id: number;
    name: string;
    roles: {
        character: string;
        episode_count: number;
    }[]
    profile_path?: string;
    order: number;
    total_episode_count: number;
}

export type TMDBTvShowCrewMember = {
    id: number;
    name: string;
    popularity: number;
    profile_path?: string;
    jobs: {
        job: string;
        episode_count: number;
    }[];
    total_episode_count: number;
}

export type TMDBTvShowCredits = {
    id: number;
    cast: TMDBTvShowCastMember[];
    crew: TMDBTvShowCrewMember[];
}

export type TMDBSimilarMovies = {
    page: number;
    results: TMDBMovieResult[];
}

export type TMDBSimilarTvShows = {
    page: number;
    results: TMDBTvShowResult[];
}

export type TMDBTrendingMovies = {
    page: number;
    results: TMDBMovieResult[];
}

export type TMDBTrendingTvShows = {
    page: number;
    results: TMDBTvShowResult[];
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
    still_path?: string;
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

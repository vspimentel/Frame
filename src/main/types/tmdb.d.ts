export type TMDBDetails = {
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
    in_library?: boolean;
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

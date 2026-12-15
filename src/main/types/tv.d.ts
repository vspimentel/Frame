import { EpisodeGroup } from "../database/schema/episode-groups";
import { TvShow } from "../database/schema/tv-show";
import { Episode } from "../database/schema/episodes";
import { EpisodeGroup } from "../database/schema/episode-groups";
import { Review } from "#types/history";
import { FormattedTMDBImage, TMDBCastMember, TMDBCrewMember, TMDBReview, TMDBTvShowResult } from "./tmdb";

export type TvShowFolder = {
    path: string;
    root: string;
    name: string;
    videoFiles: string[];
    subtitleFolder?: string;
    subtitleFiles: string[];
    torrentFiles: string[];
};


export type TvShowDetails = {
    tvShow: TvShow;
    myReviews: Review[];
    episodeGroups: (EpisodeGroup & { episodesList: Episode[] })[];
    gallery?: FormattedTMDBImage[];
    cast?: TMDBCastMember[];
    crew?: TMDBCrewMember[];
    reviews?: TMDBReview[];
    recommendations?: TMDBTvShowResult[];
};

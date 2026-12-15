import { Link, useNavigate, useParams } from "react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, CalendarDays, Clapperboard, FilePlus2, FileText, FolderOpen, Globe2, HardDrive, Headphones, Image, Images, Languages, Link2, LoaderCircle, Play, Plus, RefreshCcw, Search, Star, Tv, User, Users, Video, type LucideIcon } from "lucide-react";
import { Button } from "#components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "#components/ui/select";
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuTrigger } from "#components/ui/context-menu";
import PosterFallback from "#components/fallbacks/poster-fallback";
import ConfirmationAlert from "#components/modals/confirmation-alert";
import LocalReviewModal from "#components/modals/movies/local-review";
import ThumbnailSelectionModal from "#components/modals/tv/thumbnail-selection";
import EpisodeCard from "#components/tv/episode-card";
import { useGetTvShowDetails } from "#hooks/services/tv/useGetTvShowDetails";
import { useAppContext } from "#hooks/common/usePageContext";
import { useAskAlert } from "#hooks/common/useAskAlert";
import { useQueryClient } from "@tanstack/react-query";
import { Episode, Resolution } from "#types/common";
import { Review } from "#types/history";
import { FormattedTMDBImage, TMDBCastMember, TMDBCrewMember } from "../../main/types/tmdb";
import { calculateRating, DEFAULT_RESOLUTION, mostFrequent } from "#utils/details";
import { formatDate, formatDateShort, formatSeconds, getCountryName, safeParse, showToast } from "#utils/common";
import { MAX_RATING_VALUES } from "#utils/constants";
import { useAddSubtitleFile } from "#hooks/actions/subtitles/useAddSubtitleFile";
import { useDeleteLocalReview } from "#hooks/actions/history/useDeleteLocalReview";
import { TvShow } from "#types/tv";
import prettyBytes from "pretty-bytes";
import { DownloadSource } from "../../main/types/common";
import SourcesListModal from "#components/modals/movies/sources-list";
import { useUpdateTvShowFiles } from "#hooks/actions/tv/useUpdateTvShowFiles";

export default function TvDetailsPage() {

    return <div className="soft-scrollbar mx-auto h-full w-full max-w-[1800px] overflow-y-auto p-4 text-white md:p-7">
    </div>;
}

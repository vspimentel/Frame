import { AnimeEpisode } from "#types/anime";
import { safeParse } from "#utils/common";
import { Headphones, Languages, Video, type LucideIcon } from "lucide-react";
import { SubtitleFile } from "../../../main/types/common";
import { Resolution } from "#types/common";
import { languageLabel } from "#utils/details";

type BadgeVariant = "normal" | "warning" | "error";

const BADGE_VARIANTS: Record<BadgeVariant, string> = {
    normal: "border-white/8 bg-white/4 text-white/50",
    warning: "border-amber-200/25 bg-amber-200/8 text-amber-100/85",
    error: "border-red-300/25 bg-red-300/8 text-red-200/85",
};

function MetaBadge({ icon: Icon, label, title, variant = "normal" }: {
    icon: LucideIcon;
    label: string;
    title?: string;
    variant?: BadgeVariant;
}) {
    return (
        <span
            title={title}
            className={`inline-flex max-w-full items-center gap-1 rounded-md border px-1.5 py-1 text-[10px] ${BADGE_VARIANTS[variant]}`}
        >
            <Icon size={11} className="shrink-0 opacity-70" />
            <span className="truncate">{label}</span>
        </span>
    );
}

const includesLanguage = (list: string[], lang: string) =>
    list.some(l => l.toLowerCase() === lang.toLowerCase());

function EpisodeStreamMetadata({ episode, commonResolution, selectedAudioLanguage, selectedSubtitleLanguage }: {
    episode?: AnimeEpisode | null;
    commonResolution: string;
    selectedAudioLanguage: string;
    selectedSubtitleLanguage: string;
}) {

    const showSubtitles = selectedSubtitleLanguage !== "none";

    if (!episode || !episode.filename) {
        return (
            <div className="flex min-w-0 flex-wrap gap-1.5" aria-label="Episode media metadata">
                <MetaBadge
                    icon={Video}
                    label={"No data"}
                    title={"No resolution data available"}
                    variant={"error"}
                />
                <MetaBadge
                    icon={Headphones}
                    label={"No data"}
                    title={"No audio data available"}
                    variant={"error"}
                />
                {showSubtitles && (
                    <MetaBadge
                        icon={Languages}
                        label={"No data"}
                        title={"No subtitle data available"}
                        variant={"error"}
                    />
                )}
            </div>
        );
    }

    const resolution = safeParse<Resolution>(episode.resolution, { tag: "Unknown", width: 0, height: 0 });
    const audioLanguages = safeParse<string[]>(episode.audioLanguages, []);
    const subtitleLanguages = [
        ...safeParse<string[]>(episode.subtitleLanguages, []),
        ...safeParse<SubtitleFile[]>(episode.subtitleFiles, []).map(file => file.language),
    ];

    const uncommonResolution = commonResolution.toLowerCase() !== "unknown" && !!resolution && resolution.tag.toLowerCase() !== commonResolution.toLowerCase();

    const audioUnavailable = !!selectedAudioLanguage && !includesLanguage(audioLanguages, selectedAudioLanguage);
    const subtitleUnavailable = showSubtitles && !includesLanguage(subtitleLanguages, selectedSubtitleLanguage);

    const audioLabel = languageLabel(selectedAudioLanguage);
    const subtitleLabel = languageLabel(selectedSubtitleLanguage);

    return (
        <div className="flex min-w-0 flex-wrap gap-1.5" aria-label="Episode media metadata">
            <MetaBadge
                icon={Video}
                label={resolution?.tag ?? "Unknown"}
                title={resolution ? `${resolution.width} × ${resolution.height}` : "Resolution unknown"}
                variant={uncommonResolution ? "warning" : "normal"}
            />
            <MetaBadge
                icon={Headphones}
                label={audioUnavailable ? "Not found" : audioLabel}
                title={audioUnavailable ? `${audioLabel} was not found` : `Audio: ${audioLabel}`}
                variant={audioUnavailable ? "warning" : "normal"}
            />
            {showSubtitles && (
                <MetaBadge
                    icon={Languages}
                    label={subtitleUnavailable ? "Not found" : subtitleLabel}
                    title={subtitleUnavailable ? `${subtitleLabel} was not found` : `Subtitles: ${subtitleLabel}`}
                    variant={subtitleUnavailable ? "warning" : "normal"}
                />
            )}
        </div>
    );
}

export default EpisodeStreamMetadata;
type ProbeStream = {
    codec_type: string;
    codec_name: string;
    width: number;
    height: number;
    duration?: string;
    tags: Record<string, string>;
};

export type ProbeData = {
    streams: ProbeStream[];
};
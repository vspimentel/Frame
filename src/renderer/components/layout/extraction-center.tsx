import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { GameArchiveEvent } from "../../../main/types/game";
import { showToast } from "#utils/common";
import { awaited } from "#utils/archive";
import { Button } from "#components/ui/button";
import { Progress } from "#components/ui/progress";
import { Archive, Copy, X } from "lucide-react";

type Job = { name: string; percent: number; kind?: string };

export function ExtractionCenter() {
    const [jobs, setJobs] = useState<Record<string, Job>>({});
    const queryClient = useQueryClient();

    useEffect(() => window.electron.gameArchiveEvent((event: GameArchiveEvent) => {
        const name = event.archive.split(/[\\/]/).pop()!;

        if (event.type === "progress") {
            setJobs((current) => ({ ...current, [event.jobId]: { name, percent: event.percent, kind: event.kind } }));
            return;
        }

        setJobs(({ [event.jobId]: _, ...rest }) => rest);

        if (event.kind === "copy" || awaited.has(event.jobId)) return;

        if (event.type === "done") {
            showToast({ title: "Archive extracted", message: name, type: "success" });
            void queryClient.invalidateQueries();
        }
        if (event.type === "error") {
            showToast({ title: "Extraction failed", message: `${name}: ${event.message}`, type: "error" });
        }
    }), [showToast, queryClient]);

    const list = Object.entries(jobs);
    if (!list.length) return null;

    return (
        <div className="soft-scrollbar fixed bottom-4 right-4 z-50 max-h-[50vh] w-80 max-w-[calc(100vw-2rem)] space-y-2 overflow-y-auto rounded-2xl border border-white/10 bg-zinc-950/95 p-3 text-white shadow-xl backdrop-blur-md">
            {list.map(([jobId, job]) => (
                <div key={jobId} className="rounded-xl border border-white/8 bg-white/4 p-3">
                    <div className="mb-2 flex items-center gap-2.5">
                        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-cyan-100/15 bg-cyan-100/8 text-cyan-100/75">
                            {job.kind === "copy" ? <Copy size={15} /> : <Archive size={15} />}
                        </span>
                        <div className="min-w-0 flex-1">
                            <p className="text-[10px] font-medium uppercase tracking-wider text-white/45">{job.kind === "copy" ? "Copying" : "Extracting"}</p>
                            <p className="truncate text-xs font-medium text-white/80" title={job.name}>{job.name}</p>
                        </div>
                        <Button
                            type="button" variant="ghost" size="icon-xs" title="Cancel"
                            className="shrink-0 rounded-md text-white/45 hover:bg-white/10 hover:text-white"
                            onClick={() => {
                                if (job.kind === "copy") window.electron.cancelCopy(jobId);
                                else window.electron.cancelExtraction(jobId);
                            }}
                        >
                            <X size={14} />
                        </Button>
                    </div>
                    <div className="flex items-center gap-2">
                        <Progress
                            value={Math.max(0, Math.min(100, job.percent))}
                            aria-label={`${job.kind === "copy" ? "Copying" : "Extracting"} ${job.name}`}
                            className="min-w-0 flex-1 **:data-[slot=progress-track]:bg-white/10 **:data-[slot=progress-indicator]:bg-cyan-100/75"
                        />
                        <span className="text-[11px] tabular-nums text-white/55">{job.percent}%</span>
                    </div>
                </div>
            ))}
        </div>
    );
}

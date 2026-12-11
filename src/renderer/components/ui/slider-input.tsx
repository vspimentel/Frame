import { useEffect, useState } from "react";
import { Slider } from "./slider";

const toTuple = (v: number | readonly number[]): [number] =>
    [typeof v === "number" ? v : v[0]];

const SliderInput = ({ label, indicator, value, min, max, disabled, onCommit }: { label: string; indicator: (value: [number]) => string; value: [number]; min: number; max: number; disabled?: boolean; onCommit: (value: [number]) => void }) => {
    const [draft, setDraft] = useState<[number]>(value);

    useEffect(() => {
        setDraft(value);
    }, [value]);

    return (
        <div className="space-y-3">
            <div className="flex justify-between text-xs text-white/55">
                <span>{label}</span>
                <span className="tabular-nums text-white/75">
                    {indicator(draft)}
                </span>
            </div>
            <Slider
                min={min}
                max={max}
                step={1}
                disabled={disabled}
                value={draft}
                onValueChange={(value) => { setDraft(toTuple(value)) }}
                onValueCommitted={(value) => { onCommit(toTuple(value)) }}
                className="**:data-[slot=slider-track]:bg-white/10 **:data-[slot=slider-range]:bg-cyan-200/65 **:data-[slot=slider-thumb]:border-cyan-100 **:data-[slot=slider-thumb]:bg-zinc-100"
            />
        </div>
    )
}

export default SliderInput;
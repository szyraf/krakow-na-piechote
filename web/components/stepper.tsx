"use client";

import { useId } from "react";
import { Minus, Plus } from "lucide-react";

const BUTTON = "grid size-11 place-items-center rounded-md border hover:bg-accent active:bg-accent disabled:opacity-40";

/** Number chosen with minus and plus buttons. Nothing to type, so nothing to mistype. */
export function Stepper({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
}) {
  const labelId = useId();
  return (
    <div className="flex items-center justify-between gap-3">
      <span id={labelId}>{label}</span>
      <div role="group" aria-labelledby={labelId} className="flex items-center gap-1">
        <button type="button" aria-label={`Mniej: ${label}`} disabled={value <= min} onClick={() => onChange(value - 1)} className={BUTTON}>
          <Minus aria-hidden="true" className="size-4" />
        </button>
        <output aria-live="polite" className="w-9 text-center text-lg tabular-nums">
          {value}
        </output>
        <button type="button" aria-label={`Więcej: ${label}`} disabled={value >= max} onClick={() => onChange(value + 1)} className={BUTTON}>
          <Plus aria-hidden="true" className="size-4" />
        </button>
      </div>
    </div>
  );
}

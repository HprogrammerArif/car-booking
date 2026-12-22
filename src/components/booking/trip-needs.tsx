"use client";

import { useState } from "react";
import { Briefcase, Minus, Plus, Users } from "lucide-react";
import { MAX_BAGS, MAX_PASSENGERS } from "@/lib/booking";
import { StepButton } from "./step-button";
import { useRideUpdate } from "./ride-update";

/** Passengers and bags. Changing either re-prices, showing only classes with room for both. */
export function TripNeeds({ passengers, bags }: { passengers: number; bags: number }) {
  const ride = useRideUpdate();
  // Shown straight away; the server's answer replaces them (the parent keys this on the values).
  const [counts, setCounts] = useState({ passengers, bags });

  const change = (key: "passengers" | "bags", value: number) => {
    setCounts((c) => ({ ...c, [key]: value }));
    // A class picked earlier may no longer fit, so let the list decide again.
    ride?.update({ [key]: key === "bags" && value === 0 ? null : String(value), categoryId: null });
  };

  return (
    // Phones: no box around the counters, and side by side once both fit, so the first car shows sooner.
    <div className="grid gap-2 min-[400px]:grid-cols-2 sm:gap-3 sm:rounded-2xl sm:border sm:bg-card sm:p-4">
      <Counter
        id="passengers" label="Passengers" icon={<Users className="size-4" />}
        value={counts.passengers} min={1} max={MAX_PASSENGERS}
        onChange={(v) => change("passengers", v)}
      />
      <Counter
        id="bags" label="Bags" icon={<Briefcase className="size-4" />}
        value={counts.bags} min={0} max={MAX_BAGS}
        onChange={(v) => change("bags", v)}
      />
    </div>
  );
}

/** A labelled number with − and + buttons. */
export function Counter({ id, label, icon, value, min, max, onChange }: {
  id: string; label: string; icon: React.ReactNode; value: number; min: number; max: number; onChange: (v: number) => void;
}) {
  const noun = label.toLowerCase().replace(/s$/, "");
  return (
    <div className="flex h-12 min-w-0 items-center justify-between gap-2 rounded-xl border border-input bg-background px-3 shadow-xs dark:bg-input/30">
      <span id={`${id}-label`} className="flex min-w-0 items-center gap-2 text-sm text-muted-foreground"><span className="shrink-0">{icon}</span><span className="truncate">{label}</span></span>
      <div className="flex shrink-0 items-center gap-1" role="group" aria-labelledby={`${id}-label`}>
        <StepButton label={`Remove ${noun}`} disabled={value <= min} onClick={() => onChange(Math.max(min, value - 1))}>
          <Minus className="size-3.5" />
        </StepButton>
        <span className="w-7 text-center font-mono text-sm tabular-nums" aria-live="polite">{value}</span>
        <StepButton label={`Add ${noun}`} disabled={value >= max} onClick={() => onChange(Math.min(max, value + 1))}>
          <Plus className="size-3.5" />
        </StepButton>
      </div>
    </div>
  );
}

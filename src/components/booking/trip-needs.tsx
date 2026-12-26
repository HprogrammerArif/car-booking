"use client";

import { useState } from "react";
import { Baby, Briefcase, ChevronDown, Minus, Plus, Users } from "lucide-react";
import { MAX_BAGS, MAX_PASSENGERS } from "@/lib/booking";
import { money } from "@/lib/format";
import { MAX_CHILD_SEATS, SEAT_TYPES, seatTotal, seatsLabel, type SeatCounts, type SeatKey } from "@/lib/ride-extras";
import { cn } from "@/lib/utils";
import { StepButton } from "./step-button";
import { useRideUpdate } from "./ride-update";

/**
 * Passengers, bags and child car seats. Passengers and bags re-price showing
 * only classes with room for both; seats add their fee to every price.
 */
export function TripNeeds({ passengers, bags, seats, seatFeeCents }: { passengers: number; bags: number; seats: SeatCounts; seatFeeCents: number }) {
  const ride = useRideUpdate();
  // Shown straight away; the server's answer replaces them (the parent keys this on the values).
  const [counts, setCounts] = useState({ passengers, bags, ...seats });
  const [seatsOpen, setSeatsOpen] = useState(seatTotal(seats) > 0);
  const total = seatTotal(counts);

  const change = (key: "passengers" | "bags", value: number) => {
    setCounts((c) => ({ ...c, [key]: value }));
    // A class picked earlier may no longer fit, so let the list decide again.
    ride?.update({ [key]: key === "bags" && value === 0 ? null : String(value), categoryId: null });
  };
  const changeSeat = (key: SeatKey, value: number) => {
    setCounts((c) => ({ ...c, [key]: value }));
    ride?.update({ [key]: value ? String(value) : null });
  };

  return (
    <div className="space-y-2 sm:space-y-3 sm:rounded-2xl sm:border sm:bg-card sm:p-4">
      {/* Phones: no box around the counters, and side by side once both fit, so the first car shows sooner. */}
      <div className="grid gap-2 min-[400px]:grid-cols-2 sm:gap-3">
        <Counter
          id="passengers" label="Passengers" icon={<Users className="size-4" />}
          value={counts.passengers} min={Math.max(1, total)} max={MAX_PASSENGERS}
          onChange={(v) => change("passengers", v)}
        />
        <Counter
          id="bags" label="Bags" icon={<Briefcase className="size-4" />}
          value={counts.bags} min={0} max={MAX_BAGS}
          onChange={(v) => change("bags", v)}
        />
      </div>

      <div className="rounded-xl border border-input bg-background shadow-xs dark:bg-input/30">
        <button
          type="button" aria-expanded={seatsOpen} aria-controls="child-seats" onClick={() => setSeatsOpen((o) => !o)}
          className="flex min-h-12 w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <span className="flex min-w-0 items-center gap-2 text-sm">
            <Baby aria-hidden className="size-4 shrink-0 text-muted-foreground" />
            <span className="min-w-0">
              <span className="block font-medium">Child car seats</span>
              <span className="block truncate text-xs text-muted-foreground">
                {total ? `${seatsLabel(counts)}${seatFeeCents ? ` · ${money(total * seatFeeCents)}` : ""}` : seatFeeCents ? `${money(seatFeeCents)} per seat, provided by your driver` : "Free of charge, provided by your driver"}
              </span>
            </span>
          </span>
          <span className="flex shrink-0 items-center gap-1 text-xs font-medium text-brand-ink">
            {seatsOpen ? "Done" : total ? "Change" : "Add"}
            <ChevronDown aria-hidden className={cn("size-3.5 transition-transform", seatsOpen && "rotate-180")} />
          </span>
        </button>
        {seatsOpen && (
          <div id="child-seats" className="space-y-1 border-t px-3 pt-2 pb-3">
            {SEAT_TYPES.map((t) => {
              const value = counts[t.key];
              const full = total >= MAX_CHILD_SEATS || total >= counts.passengers;
              return (
                <div key={t.key} className="flex items-center justify-between gap-3 py-1.5">
                  <span id={`${t.key}-label`} className="min-w-0 text-sm">
                    <span className="block">{t.label}</span>
                    <span className="block text-xs text-muted-foreground">{t.hint}</span>
                  </span>
                  <div className="flex shrink-0 items-center gap-1" role="group" aria-labelledby={`${t.key}-label`}>
                    <StepButton label={`Remove ${t.label.toLowerCase()}`} disabled={value <= 0} onClick={() => changeSeat(t.key, value - 1)}>
                      <Minus className="size-3.5" />
                    </StepButton>
                    <span className="w-7 text-center font-mono text-sm tabular-nums" aria-live="polite">{value}</span>
                    <StepButton label={`Add ${t.label.toLowerCase()}`} disabled={full} onClick={() => changeSeat(t.key, value + 1)}>
                      <Plus className="size-3.5" />
                    </StepButton>
                  </div>
                </div>
              );
            })}
            <p className="pt-1 text-xs text-muted-foreground">
              {total >= MAX_CHILD_SEATS
                ? `Up to ${MAX_CHILD_SEATS} seats per ride.`
                : total >= counts.passengers
                  ? "Count each child in your passengers to add another seat."
                  : "Count each child in your passengers. Your driver brings the seats."}
            </p>
          </div>
        )}
      </div>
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

"use client";

import { useState } from "react";
import { addDays, format, parseISO } from "date-fns";
import { ArrowLeftRight, CalendarDays, Clock, Loader2, Plus, X } from "lucide-react";
import { DatePicker } from "@/components/common/date-picker";
import { TimePicker } from "@/components/common/time-picker";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AIRPORTS } from "@/lib/airports";
import { money } from "@/lib/format";
import { tidyFlight } from "@/lib/ride-extras";
import { cn } from "@/lib/utils";
import type { ReturnDraft } from "@/types";
import { PickupInput, type PickupValue } from "./pickup-input";

/** Rides can be booked this far ahead (as the booking form). */
const MAX_AHEAD_DAYS = 90;

/** What the review page worked out about the ride back. */
export type ReturnState = {
  /** The rider added a ride back. */
  open: boolean;
  /** Its places and time, with the ride's places filled in where the rider hasn't changed them. */
  value?: ReturnDraft;
  /** The earliest pickup: 15 minutes after the first ride is due to get there, on the ride back's clock. */
  earliest: { date: string; time: string; text: string };
  /** "PST": whose clock the time is on. */
  zoneLabel?: string;
  /** Its price, once places and time are set. */
  quote?: { quoteToken: string; fareCents: number; heldForMs: number; when: string };
  /** Why it can't be priced or booked as it is. */
  problem?: string;
  /** Its pickup is an airport: ask for the flight. */
  airport: boolean;
};

const placeOf = (code: string | undefined, address: string, lat?: number, lng?: number): PickupValue => ({
  code: code ?? AIRPORTS.find((a) => a.lat === lat && a.lng === lng)?.code, address, lat, lng,
});

/**
 * "Add a ride back" on the review step: the trip back, booked with the ride,
 * from any place at any time after it. Each change that can be priced goes
 * into the page's address (`go`), and the page prices it on the server.
 */
export function ReturnRide({ state, categoryName, pending, go, flight, onFlightChange, highlight }: {
  state: ReturnState;
  /** Sets the ride back (undefined removes it); `pending` while the page reloads with it. */
  go: (ret: ReturnDraft | undefined) => void;
  pending: boolean;
  categoryName: string;
  flight: string;
  onFlightChange: (value: string) => void;
  /** The rider tried to book with the ride back unfinished. */
  highlight?: string;
}) {
  if (!state.open || !state.value) {
    return (
      <button
        type="button" disabled={pending}
        onClick={() => go({ pickup: "", destination: "", date: "", time: "" })}
        className="flex w-full items-center gap-3 rounded-xl border border-dashed border-foreground/20 p-3 text-left transition-colors hover:border-foreground/40 hover:bg-muted/50 disabled:opacity-60"
      >
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary/15 text-brand-ink">
          {pending ? <Loader2 aria-hidden className="size-4 animate-spin" /> : <ArrowLeftRight aria-hidden className="size-4" />}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-medium">Add a ride back</span>
          <span className="block text-xs text-muted-foreground">Book your trip back now. Pick where from and when.</span>
        </span>
        <Plus aria-hidden className="size-4 shrink-0 text-muted-foreground" />
      </button>
    );
  }
  return (
    <ReturnEditor
      // Starts again from the page's values when the ride back is first added.
      key={state.value.pickupLat === undefined ? "empty" : "set"}
      state={state} value={state.value} categoryName={categoryName}
      pending={pending} go={go} flight={flight} onFlightChange={onFlightChange} highlight={highlight}
    />
  );
}

function ReturnEditor({ state, value, categoryName, pending, go, flight, onFlightChange, highlight }: {
  state: ReturnState; value: ReturnDraft; categoryName: string;
  pending: boolean; go: (ret: ReturnDraft | undefined) => void;
  flight: string; onFlightChange: (value: string) => void; highlight?: string;
}) {
  // What's typed; places only count once picked from the list (with coordinates).
  const [from, setFrom] = useState<PickupValue>(placeOf(value.pickupCode, value.pickup, value.pickupLat, value.pickupLng));
  const [to, setTo] = useState<PickupValue>(placeOf(undefined, value.destination, value.destinationLat, value.destinationLng));
  const [date, setDate] = useState(value.date || state.earliest.date);
  const [time, setTime] = useState(value.time);
  const [flightError, setFlightError] = useState<string>();
  const picked = (p: PickupValue) => p.lat !== undefined && p.lng !== undefined;

  const send = (next: { from?: PickupValue; to?: PickupValue; date?: string; time?: string }) => {
    const f = next.from ?? from, t = next.to ?? to;
    if (!picked(f) || !picked(t)) return;
    go({
      pickupCode: f.code, pickup: f.address, pickupLat: f.lat, pickupLng: f.lng,
      destination: t.address, destinationLat: t.lat, destinationLng: t.lng,
      date: next.date ?? date, time: next.time ?? time,
    });
  };
  const earliest = parseISO(state.earliest.date);
  const minTime = date === state.earliest.date ? state.earliest.time : undefined;
  const checkFlight = () => {
    if (!flight.trim()) return setFlightError(undefined);
    const tidy = tidyFlight(flight);
    if (tidy) { onFlightChange(tidy); setFlightError(undefined); } else setFlightError("Enter the flight number like AA 1234.");
  };

  return (
    <section
      id="ride-back" aria-labelledby="ride-back-title"
      className={cn("space-y-3 rounded-xl border p-3 sm:p-4", highlight ? "border-destructive ring-2 ring-destructive/20" : "border-foreground/15")}
    >
      <div className="flex items-center justify-between gap-3">
        <h3 id="ride-back-title" className="flex items-center gap-2 text-sm font-semibold">
          <ArrowLeftRight aria-hidden className="size-4 text-brand-ink" /> Ride back
        </h3>
        <button type="button" onClick={() => go(undefined)} disabled={pending} className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-muted-foreground hover:bg-muted hover:text-foreground">
          <X aria-hidden className="size-3.5" /> Remove
        </button>
      </div>

      <div className="relative rounded-xl border bg-background">
        <span aria-hidden className="absolute bottom-[1.6rem] left-[1.15rem] top-[1.6rem] border-l-2 border-dashed border-foreground/15" />
        <div className="relative flex items-center">
          <span aria-hidden className="absolute left-4 size-2.5 rounded-full border-2 border-foreground" />
          <label htmlFor="back-from" className="sr-only">Ride back from</label>
          <PickupInput
            id="back-from" label="Ride back from" value={from} placeholder="Where from?"
            onChange={(v) => { setFrom(v); if (picked(v)) send({ from: v }); }}
            inputClassName="h-12 w-full truncate rounded-t-xl bg-transparent pl-10 pr-3 text-[15px] outline-none placeholder:text-muted-foreground"
          />
        </div>
        <div className="mx-3 h-px bg-border" />
        <div className="relative flex items-center">
          <span aria-hidden className="absolute left-4 size-2.5 rounded-[3px] bg-foreground" />
          <label htmlFor="back-to" className="sr-only">Ride back to</label>
          <PickupInput
            id="back-to" label="Ride back to" value={to} placeholder="Where to?"
            onChange={(v) => { setTo(v); if (picked(v)) send({ to: v }); }}
            inputClassName="h-12 w-full truncate rounded-b-xl bg-transparent pl-10 pr-3 text-[15px] outline-none placeholder:text-muted-foreground"
          />
        </div>
      </div>

      <div className="grid gap-3 min-[430px]:grid-cols-2 min-[430px]:gap-2">
        <div className="space-y-1.5">
          <Label htmlFor="back-date" className="flex items-center gap-1.5 text-xs text-muted-foreground"><CalendarDays aria-hidden className="size-3.5" /> Date</Label>
          <DatePicker
            id="back-date" short min={earliest} max={addDays(earliest, MAX_AHEAD_DAYS)} value={date} placeholder="Choose"
            onChange={(d) => {
              // A day change can leave the time before the earliest one: clear it.
              const t = d === state.earliest.date && time && time < state.earliest.time ? "" : time;
              setDate(d); setTime(t); send({ date: d, time: t });
            }}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="back-time" className="flex items-center gap-1.5 text-xs text-muted-foreground"><Clock aria-hidden className="size-3.5" /> Pickup time{state.zoneLabel ? ` (${state.zoneLabel})` : ""}</Label>
          <TimePicker
            id="back-time" value={time} minTime={minTime} placeholder="Choose" invalid={!!highlight && !time}
            onChange={(t) => { setTime(t); send({ time: t }); }}
            onPickTomorrow={(t) => { const d = format(addDays(parseISO(date), 1), "yyyy-MM-dd"); setDate(d); setTime(t); send({ date: d, time: t }); }}
          />
        </div>
      </div>
      <p className="text-xs text-muted-foreground">From {state.earliest.text} or later, after your first ride gets there.</p>

      {state.airport && (
        <div className="space-y-1.5">
          <Label htmlFor="returnFlightNumber">Flight you arrive on <span className="font-normal text-muted-foreground">(recommended)</span></Label>
          <Input
            id="returnFlightNumber" name="returnFlightNumber" value={flight} maxLength={12} autoComplete="off" autoCapitalize="characters" spellCheck={false}
            placeholder="e.g. AA 1234" onChange={(e) => onFlightChange(e.target.value)} onBlur={checkFlight}
            aria-invalid={!!flightError} className="uppercase placeholder:normal-case"
          />
          {flightError
            ? <p role="alert" className="text-xs text-destructive">{flightError}</p>
            : <p className="text-xs text-muted-foreground">Your driver follows it and times the pickup to the landing.</p>}
        </div>
      )}

      <div aria-live="polite" className="flex items-start justify-between gap-3 border-t pt-3 text-sm">
        {pending ? (
          <span className="flex items-center gap-2 text-muted-foreground"><Loader2 aria-hidden className="size-4 animate-spin" /> Updating the price…</span>
        ) : state.quote ? (
          <>
            <span className="min-w-0">
              <span className="block font-medium">{categoryName}</span>
              <span className="block text-xs text-muted-foreground">{state.quote.when}</span>
            </span>
            <span className="font-semibold tabular-nums">{money(state.quote.fareCents)}</span>
          </>
        ) : state.problem ? (
          <span role="alert" className="text-amber-700 dark:text-amber-400">{state.problem}</span>
        ) : (
          <span className="text-muted-foreground">{!picked(from) || !picked(to) ? "Choose both places from the list to see the price." : "Choose a pickup time to see the price."}</span>
        )}
      </div>
      {highlight && <p role="alert" className="text-sm text-destructive">{highlight}</p>}
      <p className="text-xs text-muted-foreground">A separate ride with its own driver, in the same class, for the same passengers, bags and child seats. You can cancel either ride on its own.</p>
    </section>
  );
}

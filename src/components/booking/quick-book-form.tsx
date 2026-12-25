"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { addDays, format, parseISO } from "date-fns";
import { ArrowRight, Briefcase, CalendarDays, Clock, Hourglass, Search, Users } from "lucide-react";
import { z } from "zod";
import { DatePicker } from "@/components/common/date-picker";
import { TimePicker } from "@/components/common/time-picker";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { trackEvent } from "@/lib/analytics";
import { clockAt, pickupZone, zonedInstant, zoneName } from "@/lib/pickup-time";
import { draftFromParams, draftToParams, hoursLabel, MAX_BAGS, MAX_PASSENGERS, TRIP_TYPES } from "@/lib/booking";
import type { HourlyOptions } from "@/lib/booking-options";
import { addressProblem, type PlaceValue } from "./address-input";
import { AIRPORTS } from "@/lib/airports";
import { PickupInput, type PickupValue } from "./pickup-input";
import { Counter } from "./trip-needs";
import type { BookingDraft, TripType } from "@/types";

/** Scheduled rides must be booked at least this far ahead (matches the API). */
const MIN_LEAD_MINUTES = 15;

const schema = z.object({
  pickup: z.string(),
  destination: z.string(),
  tripType: z.enum(TRIP_TYPES.map((t) => t.value) as [TripType, ...TripType[]]),
  date: z.string(),
  time: z.string(),
  passengers: z.number().int().min(1, "At least 1 passenger").max(MAX_PASSENGERS, `Up to ${MAX_PASSENGERS} passengers`),
  pickupLat: z.number().optional(),
  pickupLng: z.number().optional(),
}).superRefine((v, ctx) => {
  if (v.tripType === "immediate") return;
  if (!v.date) ctx.addIssue({ code: "custom", path: ["date"], message: "Choose a date" });
  if (!v.time) ctx.addIssue({ code: "custom", path: ["time"], message: "Choose a time" });
  if (!v.date || !v.time) return;
  // Read on the pickup's clock, wherever the rider is.
  const at = zonedInstant(v.date, v.time, pickupZone(v.pickupLat, v.pickupLng));
  if (Number.isNaN(at.getTime())) {
    ctx.addIssue({ code: "custom", path: ["date"], message: "Choose a valid date" });
  } else if (at.getTime() < Date.now() + MIN_LEAD_MINUTES * 60_000) {
    const past = at.getTime() < Date.now();
    ctx.addIssue({
      code: "custom",
      path: [past ? "date" : "time"],
      message: past ? "That time has passed" : `Book at least ${MIN_LEAD_MINUTES} minutes ahead, or choose Ride now`,
    });
  }
});

/** Scheduled rides can be booked at most this far ahead (matches the API). */
const MAX_AHEAD_DAYS = 90;

/** The first bookable 15-minute slot today on the pickup's clock, as HH:mm ("24:00" once today is over). */
function earliestSlotToday(zone: string) {
  const soonest = clockAt(zone, new Date(Date.now() + MIN_LEAD_MINUTES * 60_000));
  // Too close to midnight: the lead time runs into tomorrow, so nothing is left today.
  if (soonest.date !== clockAt(zone).date) return "24:00";
  const m = Math.ceil(soonest.minutes / 15) * 15;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}

/** Today on the pickup's clock, as YYYY-MM-DD. */
const localToday = (zone: string) => clockAt(zone).date;

export function QuickBookForm({
  initial, submitLabel = "See vehicles and prices", className, layout = "card", draft: controlled, onDraftChange, hourly,
}: {
  initial?: BookingDraft; submitLabel?: string; className?: string; layout?: "card" | "bar";
  /** Hourly bookings as admins set them up; null or missing: not offered. */
  hourly?: HourlyOptions | null;
  /** Pass both to keep the ride outside the form, e.g. so a map beside it can follow and change it. */
  draft?: BookingDraft; onDraftChange?: React.Dispatch<React.SetStateAction<BookingDraft>>;
}) {
  const router = useRouter();
  const [own, setOwn] = useState<BookingDraft>(initial ?? draftFromParams(new URLSearchParams()));
  const draft = controlled ?? own;
  const setDraft = onDraftChange ?? setOwn;
  const [errors, setErrors] = useState<Record<string, string>>({});
  // Dates and times are on the pickup's clock (see pickup-time.ts).
  const zone = pickupZone(draft.pickupLat, draft.pickupLng);
  // The clock is only read after mount; reading it during prerender fails the build.
  const [mounted, setMounted] = useState(false);
  const today = mounted ? localToday(zone) : undefined;
  // "PST" beside the time, once a pickup is chosen, so a rider elsewhere knows whose clock it is.
  const zoneLabel = mounted && draft.pickupLat !== undefined ? zoneName(zone) : undefined;
  const set = <K extends keyof BookingDraft>(k: K, v: BookingDraft[K]) => setDraft((d) => ({ ...d, [k]: v }));
  const destinationValue: PlaceValue = { address: draft.destination, lat: draft.destinationLat, lng: draft.destinationLng };
  // A drop-off picked from the airport list shows as that airport, like the pickup does.
  const destinationCode = AIRPORTS.find((a) => a.lat === draft.destinationLat && a.lng === draft.destinationLng)?.code;
  const destinationPick = { ...destinationValue, code: destinationCode };
  const pickupValue: PickupValue = { code: draft.pickupCode, address: draft.pickup, lat: draft.pickupLat, lng: draft.pickupLng };
  const setPickup = (v: PickupValue) =>
    setDraft((d) => ({ ...d, pickupCode: v.code, pickup: v.address, pickupLat: v.lat, pickupLng: v.lng }));
  const setDestination = (v: PlaceValue) => setDraft((d) => ({ ...d, destination: v.address, destinationLat: v.lat, destinationLng: v.lng }));
  const scheduled = draft.tripType !== "immediate";
  // "Hourly" only while admins offer it; an old link asking for it falls back to scheduling.
  const tripTypes = TRIP_TYPES.filter((t) => t.value !== "hourly" || hourly);
  const isHourly = draft.tripType === "hourly" && !!hourly;
  const hourChoices = hourly ? Array.from({ length: hourly.maxHours - hourly.minHours + 1 }, (_, i) => hourly.minHours + i) : [];
  const dropoffLabel = isHourly ? "Ends at (optional)" : "Drop-off";
  const dropoffPlaceholder = isHourly ? "Where it ends, if you know" : "Where to?";
  const locationError = errors.pickup ?? errors.destination;
  // `today` is only known after mount; reading the clock during prerender fails the build. The fixed
  // placeholder is never seen: the picker can't open before mount, and it re-centres on its range when it does.
  const minDate = parseISO(today ?? "1970-01-01");
  const maxDate = addDays(minDate, MAX_AHEAD_DAYS);
  const minTime = today && draft.date === today ? earliestSlotToday(zone) : undefined;
  // A time picked from the list's Tomorrow section (shown when the date is today) moves the date along with it.
  const pickTomorrow = (time: string) => setDraft((d) => ({ ...d, date: format(addDays(parseISO(localToday(zone)), 1), "yyyy-MM-dd"), time }));
  // Moving the date to today can leave the time in the past, so bump it to the first open slot.
  const setDate = (date: string) => setDraft((d) => {
    const earliest = date === localToday(zone) ? earliestSlotToday(zone) : undefined;
    return { ...d, date, time: earliest && d.time < earliest && earliest < "24:00" ? earliest : d.time };
  });

  // Filled after mount so server and client render the same initial HTML.
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      setMounted(true);
      setDraft((d) => (d.tripType !== "immediate" && !d.date ? { ...d, date: localToday(zone) } : d));
    });
    return () => cancelAnimationFrame(frame);
  }, [setDraft, zone]);

  // Never show a time that's already too soon for today: move it to the first open slot,
  // or, when nothing is left today (just before midnight), move the date to tomorrow.
  useEffect(() => {
    if (minTime && minTime < "24:00") setDraft((d) => (d.time < minTime ? { ...d, time: minTime } : d));
    else if (minTime && today) setDraft((d) => (d.date === today ? { ...d, date: format(addDays(parseISO(today), 1), "yyyy-MM-dd") } : d));
  }, [minTime, today, setDraft]);

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const res = schema.safeParse(draft);
    const found: Record<string, string> = res.success ? {} : Object.fromEntries(res.error.issues.map((i) => [String(i.path[0]), i.message]));
    const pickupError = draft.pickupCode || (draft.pickupLat !== undefined && draft.pickupLng !== undefined && draft.pickup)
      ? null
      : draft.pickup.trim() ? "Choose the pickup from the suggestions" : "Enter a pickup airport or address";
    // By the hour, the drop-off may be left out; one that's typed must still be picked.
    const destinationError = isHourly && !draft.destination.trim() ? null : addressProblem(destinationValue, "destination");
    if (isHourly && !draft.hours) found.hours = "Choose how many hours";
    if (pickupError) found.pickup = pickupError;
    if (destinationError) found.destination = destinationError;
    if (Object.keys(found).length) {
      setErrors(found);
      return;
    }
    setErrors({});
    const at = draft.tripType === "immediate" ? undefined : zonedInstant(draft.date, draft.time, zone).toISOString();
    trackEvent("Search", { trip: draft.tripType, airport: !!draft.pickupCode });
    router.push(`/book/vehicles?${draftToParams({ ...draft, at }).toString()}`);
  }

  function pickTripType(v: TripType) {
    set("tripType", v);
    if (v !== "immediate" && !draft.date) set("date", localToday(zone));
    // Start hourly at the shortest booking allowed, or keep a choice that still fits.
    if (v === "hourly" && hourly && !(draft.hours && draft.hours >= hourly.minHours && draft.hours <= hourly.maxHours)) set("hours", hourly.minHours);
  }

  // A link asking for "hourly" while it isn't offered books a scheduled ride instead.
  useEffect(() => {
    if (draft.tripType === "hourly" && !hourly) setDraft((d) => ({ ...d, tripType: "scheduled" }));
  }, [draft.tripType, hourly, setDraft]);

  if (layout === "bar") {
    const firstError = errors.pickup ?? errors.destination ?? errors.hours ?? errors.date ?? errors.time;
    return (
      <form onSubmit={onSubmit} noValidate className={cn("w-full", className)}>
        {/* trip type */}
        <div role="tablist" aria-label="Trip type" className="mx-auto mb-4 flex w-fit max-w-full gap-0.5 rounded-full border bg-card/60 p-1 backdrop-blur min-[380px]:gap-1 min-[380px]:p-1.5">
          {tripTypes.map((t) => {
            const selected = draft.tripType === t.value;
            return (
              <button
                key={t.value} type="button" role="tab" aria-selected={selected}
                onClick={() => pickTripType(t.value as TripType)}
                className={cn("relative h-10 rounded-full px-2.5 text-[13px] font-medium transition-colors min-[380px]:px-3 sm:h-11 sm:px-5 sm:text-sm",
                  selected ? "text-primary-foreground" : "text-muted-foreground hover:text-foreground")}
              >
                {selected && (
                  <motion.span layoutId="trip-pill-bar" className="absolute inset-0 rounded-full bg-primary" transition={{ type: "spring", stiffness: 500, damping: 38 }} />
                )}
                <span className="relative whitespace-nowrap">{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* the bar */}
        <div className="flex flex-col rounded-3xl border bg-card p-1.5 text-left shadow-2xl shadow-black/40 md:h-[72px] md:flex-row md:items-stretch md:rounded-[26px]">
          <BarSegment id="pickup-bar" label="Pickup" invalid={!!errors.pickup} marker={<span className="size-2.5 rounded-full border-2 border-foreground" />} className="md:flex-[1.1]">
            <PickupInput
              id="pickup-bar" value={pickupValue} onChange={setPickup}
              placeholder="Airport or address" invalid={!!errors.pickup}
              inputClassName="w-full truncate bg-transparent pr-2 text-[15px] outline-none placeholder:text-muted-foreground"
            />
          </BarSegment>

          <span aria-hidden className="mx-4 h-px bg-border md:mx-0 md:my-3 md:h-auto md:w-px" />

          <BarSegment id="destination-bar" label={dropoffLabel} invalid={!!errors.destination} marker={<span className="size-2.5 rounded-[3px] bg-foreground" />} className="md:flex-[1.1]">
            <PickupInput
              id="destination-bar" value={destinationPick} onChange={setDestination} label="Drop-off"
              placeholder={dropoffPlaceholder} invalid={!!errors.destination}
              inputClassName="w-full truncate bg-transparent pr-6 text-[15px] outline-none placeholder:text-muted-foreground"
            />
          </BarSegment>

          <AnimatePresence initial={false}>
            {scheduled && (
              <motion.div
                key="when"
                initial={{ opacity: 0, width: 0 }}
                animate={{ opacity: 1, width: "auto" }}
                exit={{ opacity: 0, width: 0 }}
                transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                className="flex flex-col overflow-hidden md:flex-row"
              >
                <span aria-hidden className="mx-4 h-px bg-border md:mx-0 md:my-3 md:h-auto md:w-px" />
                <BarSegment id="date-bar" label="Date" invalid={!!errors.date} marker={<CalendarDays className="size-4 text-muted-foreground" />} className="md:w-[11.5rem]">
                  <DatePicker id="date-bar" variant="bare" popoverClassName="dark" min={minDate} max={maxDate} value={draft.date} onChange={setDate} placeholder="Choose a date" aria-invalid={!!errors.date} />
                </BarSegment>
                <span aria-hidden className="mx-4 h-px bg-border md:mx-0 md:my-3 md:h-auto md:w-px" />
                <BarSegment id="time-bar" label={zoneLabel ? `Time (${zoneLabel})` : "Time"} invalid={!!errors.time} marker={<Clock className="size-4 text-muted-foreground" />} className="md:w-[10.75rem]">
                  <TimePicker id="time-bar" variant="bare" popoverClassName="dark" value={draft.time} minTime={minTime} onChange={(v) => set("time", v)} onPickTomorrow={pickTomorrow} invalid={!!errors.time} />
                </BarSegment>
                {isHourly && (
                  <>
                    <span aria-hidden className="mx-4 h-px bg-border md:mx-0 md:my-3 md:h-auto md:w-px" />
                    <BarSegment id="hours-bar" label="For" invalid={!!errors.hours} marker={<Hourglass className="size-4 text-muted-foreground" />} className="md:w-[9rem]">
                      <select id="hours-bar" value={draft.hours ?? ""} onChange={(e) => set("hours", Number(e.target.value))} className="w-full bg-transparent text-[15px] font-medium outline-none [&>option]:text-foreground">
                        {hourChoices.map((h) => <option key={h} value={h}>{hoursLabel(h)}</option>)}
                      </select>
                    </BarSegment>
                  </>
                )}
              </motion.div>
            )}
          </AnimatePresence>

          <button
            type="submit"
            className="group mt-1.5 flex h-14 shrink-0 items-center justify-center gap-2 rounded-[20px] bg-primary px-7 text-[15px] font-semibold text-primary-foreground transition-[opacity,transform] hover:opacity-90 active:scale-[0.98] md:mt-0 md:h-auto"
          >
            <Search className="size-4" />
            {submitLabel}
            <ArrowRight className="size-4 -ml-1 w-0 opacity-0 transition-all group-hover:ml-0 group-hover:w-4 group-hover:opacity-100" />
          </button>
        </div>

        <div className="mt-3 h-5 text-center text-xs">
          {firstError ? (
            <p role="alert" className="text-destructive">{firstError}</p>
          ) : (
            <p className="text-muted-foreground">Pay when you book. Full refund before a driver accepts.</p>
          )}
        </div>
      </form>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className={cn("space-y-3 rounded-2xl border bg-card p-5 shadow-sm", className)}>
      {/* trip type */}
      <div role="tablist" aria-label="Trip type" className={cn("grid gap-1 rounded-xl bg-muted p-1", tripTypes.length === 4 ? "grid-cols-2 min-[420px]:grid-cols-4" : "grid-cols-3")}>
        {tripTypes.map((t) => {
          const selected = draft.tripType === t.value;
          return (
            <button
              key={t.value} type="button" role="tab" aria-selected={selected}
              onClick={() => pickTripType(t.value as TripType)}
              className={cn("relative rounded-lg px-1 py-1.5 text-[13px] font-medium transition-colors sm:px-2 sm:text-sm",
                selected ? "text-foreground" : "text-muted-foreground hover:text-foreground")}
            >
              {selected && (
                <motion.span layoutId="trip-pill" className="absolute inset-0 rounded-lg bg-background shadow-sm" transition={{ type: "spring", stiffness: 500, damping: 38 }} />
              )}
              <span className="relative whitespace-nowrap">{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* pickup → destination */}
      <div>
        <div
          className={cn(
            "relative rounded-xl border border-input bg-background shadow-xs transition-colors hover:border-foreground/30 focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 dark:bg-input/30",
            locationError && "border-destructive/60",
          )}
        >
          {/* rail */}
          <span aria-hidden className="pointer-events-none absolute left-[18px] top-[23px] size-2.5 rounded-full border-2 border-foreground" />
          <span aria-hidden className="pointer-events-none absolute left-[22px] top-[35px] h-[32px] w-px bg-foreground/30" />
          <span aria-hidden className="pointer-events-none absolute left-[18px] top-[70px] size-2.5 rounded-[3px] bg-foreground" />

          <label htmlFor="pickup" className="sr-only">Pickup</label>
          <PickupInput
            id="pickup" value={pickupValue} onChange={setPickup} locate={!scheduled}
            placeholder="Pickup: airport or address" invalid={!!errors.pickup}
            inputClassName="h-14 w-full truncate rounded-t-xl bg-transparent pl-11 pr-4 text-[15px] outline-none placeholder:text-muted-foreground"
          />
          <div className="ml-11 mr-4 border-t" />
          <label htmlFor="destination" className="sr-only">Destination</label>
          <PickupInput
            id="destination" value={destinationPick} onChange={setDestination} label="Drop-off"
            placeholder={dropoffPlaceholder} invalid={!!errors.destination}
            inputClassName="h-14 w-full truncate rounded-b-xl bg-transparent pl-11 pr-10 text-[15px] outline-none placeholder:text-muted-foreground"
          />
        </div>
        {locationError && <p role="alert" className="mt-1.5 text-xs text-destructive">{locationError}</p>}
      </div>

      {/* schedule */}
      <AnimatePresence initial={false}>
        {scheduled && (
          <motion.div
            key="schedule"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            <div className="grid grid-cols-1 gap-3 pt-0.5 min-[400px]:grid-cols-2">
              <Field id="date" label="Date" error={errors.date}>
                <DatePicker id="date" short min={minDate} max={maxDate} value={draft.date} onChange={setDate} placeholder="Choose a date" aria-invalid={!!errors.date} />
              </Field>
              <Field id="time" label={zoneLabel ? `Time (${zoneLabel})` : "Time"} error={errors.time}>
                <TimePicker id="time" value={draft.time} minTime={minTime} onChange={(v) => set("time", v)} onPickTomorrow={pickTomorrow} invalid={!!errors.time} />
              </Field>
            </div>
            {isHourly && (
              <div className="pt-3">
                <Field id="hours" label="How long" error={errors.hours}>
                  <select
                    id="hours" value={draft.hours ?? ""} onChange={(e) => set("hours", Number(e.target.value))}
                    aria-invalid={!!errors.hours}
                    className="h-12 w-full rounded-xl border border-input bg-background px-3 text-[15px] shadow-xs outline-none focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"
                  >
                    {hourChoices.map((h) => <option key={h} value={h}>{hoursLabel(h)}</option>)}
                  </select>
                </Field>
                <p className="mt-1.5 text-xs text-muted-foreground">The car and driver are yours for the whole time, going wherever you ask.</p>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* passengers and bags */}
      <div className="grid gap-3 sm:grid-cols-2">
        <Counter
          id="passengers" label="Passengers" icon={<Users className="size-4" />}
          value={draft.passengers} min={1} max={MAX_PASSENGERS}
          onChange={(v) => set("passengers", v)}
        />
        <Counter
          id="bags" label="Bags" icon={<Briefcase className="size-4" />}
          value={draft.bags ?? 0} min={0} max={MAX_BAGS}
          onChange={(v) => set("bags", v)}
        />
      </div>
      {errors.passengers && <p role="alert" className="text-xs text-destructive">{errors.passengers}</p>}

      <button
        type="submit"
        className="group flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary text-[15px] font-medium text-primary-foreground transition-[opacity,transform] hover:opacity-90 active:scale-[0.99]"
      >
        {submitLabel}
        <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
      </button>
      <p className="text-center text-xs text-muted-foreground">Pay when you book. Full refund before a driver accepts.</p>
    </form>
  );
}

function BarSegment({ id, label, marker, invalid, className, children }: {
  id: string; label: string; marker: React.ReactNode; invalid?: boolean; className?: string; children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "flex min-w-0 items-center gap-3 rounded-[20px] px-4 py-3 transition-colors hover:bg-muted/50 focus-within:bg-muted md:py-0",
        invalid && "bg-destructive/10 hover:bg-destructive/10",
        className,
      )}
    >
      <span aria-hidden className="grid size-4 shrink-0 place-items-center">{marker}</span>
      <div className="min-w-0 flex-1">
        <label htmlFor={id} className="block font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">{label}</label>
        {children}
      </div>
    </div>
  );
}

function Field({ id, label, error, children }: { id: string; label: string; error?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id} className="sr-only">{label}</Label>
      {children}
      {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
    </div>
  );
}

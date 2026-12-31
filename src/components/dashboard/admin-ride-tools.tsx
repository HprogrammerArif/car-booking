"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { AlertTriangle, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { AssignCandidate } from "@/lib/api/types";
import type { OpenJobItem } from "@/lib/dashboards/types";
import { assignDriver, editBooking, refundRide, type Result } from "@/lib/dashboards/actions";
import { money } from "@/lib/format";
import { cn } from "@/lib/utils";

const card = "rounded-2xl bg-card p-5 ring-1 ring-foreground/5 md:p-6";
const selectClass = "h-10 w-full rounded-lg border border-input bg-background px-2.5 text-sm shadow-xs outline-none hover:border-foreground/30 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

function useAction() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  const go = (fn: () => Promise<Result>, done: string, after?: () => void) => {
    setError(undefined);
    start(async () => {
      const res = await fn();
      if (!res.ok) { toast.error(res.error); return setError(res.error); }
      toast.success(done);
      after?.();
      router.refresh();
    });
  };
  return { pending, error, go };
}

/**
 * Gives the rider money back after the ride: all of what is left, or part.
 * By default the fleet and driver give back their share from their payouts.
 */
export function RefundCard({ bookingId, refundableCents }: { bookingId: string; refundableCents: number }) {
  const { pending, error, go } = useAction();
  const [open, setOpen] = useState(false);
  const [dollars, setDollars] = useState("");
  const [reason, setReason] = useState("");
  const [takeBack, setTakeBack] = useState(true);
  const cents = Math.round(Number(dollars) * 100) || 0;
  if (!open)
    return (
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">{money(refundableCents)} can still be refunded.</p>
        <Button variant="outline" onClick={() => setOpen(true)}>Refund the rider</Button>
      </div>
    );
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => { e.preventDefault(); go(() => refundRide(bookingId, { dollars, reason, takeBack }), `Refunded ${money(cents)}`, () => { setOpen(false); setDollars(""); setReason(""); }); }}
    >
      <div className="space-y-1.5">
        <Label htmlFor="refund-amount">Amount</Label>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-32">
            <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-muted-foreground">$</span>
            <Input id="refund-amount" inputMode="decimal" value={dollars} onChange={(e) => setDollars(e.target.value)} placeholder="0.00" className="pl-6" />
          </div>
          <Button type="button" size="sm" variant="ghost" onClick={() => setDollars((refundableCents / 100).toFixed(2))}>All {money(refundableCents)}</Button>
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="refund-reason">Why (the rider sees this)</Label>
        <Textarea id="refund-reason" rows={2} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. The driver arrived 20 minutes late." />
      </div>
      <label className="flex cursor-pointer items-start gap-3 rounded-lg border p-3 text-sm">
        <input type="checkbox" checked={takeBack} onChange={(e) => setTakeBack(e.target.checked)} className="mt-0.5 size-4 accent-primary" />
        <span>
          <span className="font-medium">Take it back from the fleet and driver</span>
          <span className="block text-muted-foreground">{takeBack ? "Their payouts for this ride give back the same share of the refund." : "Off: Rezerve pays the whole refund; their payouts stay as they are."}</span>
        </span>
      </label>
      {cents > refundableCents && <p className="flex items-center gap-2 text-sm text-destructive"><AlertTriangle aria-hidden className="size-4" />At most {money(refundableCents)} is left to refund.</p>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={pending || cents < 1 || cents > refundableCents || reason.trim().length < 3}>
          {pending && <Loader2 aria-hidden className="size-4 animate-spin" />}Refund {cents > 0 ? money(cents) : ""}
        </Button>
        <Button type="button" variant="ghost" disabled={pending} onClick={() => setOpen(false)}>Cancel</Button>
      </div>
    </form>
  );
}

const pairOf = (c: AssignCandidate) => `${c.driverId}:${c.vehicleId}`;

/**
 * A driver-and-car picker with its button. Busy drivers are listed but can't be
 * picked; the ride's current driver is left out. `showFleet` names each car's fleet (admins).
 */
function AssignForm({ bookingId, candidates, scope, change, inputId, showFleet, compact, seats, onDone }: {
  bookingId: string; candidates: AssignCandidate[]; scope: "admin" | "provider"; change: boolean; inputId: string; showFleet: boolean; compact?: boolean;
  /** "1 toddler seat": the ride needs these, so whoever assigns confirms the driver will bring them. */
  seats?: string;
  /** Runs once the ride is given, e.g. to take it off a list. */
  onDone?: () => void;
}) {
  const { pending, error, go } = useAction();
  const others = candidates.filter((c) => !c.current);
  const free = others.filter((c) => !c.busyWith);
  const [choice, setChoice] = useState(free[0] ? pairOf(free[0]) : "");
  const [driverId, vehicleId] = choice.split(":");
  const [seatsOk, setSeatsOk] = useState(false);
  const label = change ? "Change driver" : "Assign driver";
  if (others.length === 0)
    return <p className={cn("text-sm text-muted-foreground", !compact && "mt-4")}>{change ? "No other driver has a car that fits this ride." : "None of your drivers has a car that fits this ride."}</p>;
  return (
    <form
      className={cn(compact ? "flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-end" : "mt-4 space-y-3")}
      onSubmit={(e) => { e.preventDefault(); if (driverId) go(() => assignDriver(bookingId, driverId, vehicleId, scope, !!seats && seatsOk), change ? "Driver changed" : "Driver assigned", onDone); }}
    >
      <div className="min-w-0 flex-1 space-y-1.5">
        <Label htmlFor={inputId} className={cn(compact && "sr-only")}>{change ? "New driver and car" : "Driver and car"}</Label>
        <select id={inputId} className={selectClass} value={choice} onChange={(e) => setChoice(e.target.value)} required>
          {free.length === 0 && <option value="">Everyone is busy then</option>}
          {others.map((c) => (
            <option key={pairOf(c)} value={pairOf(c)} disabled={!!c.busyWith}>
              {c.driverName}, {c.vehicle} ({c.licensePlate}){showFleet ? ` · ${c.fleet}` : ""}{c.busyWith ? ` · busy with ${c.busyWith}` : ""}
            </option>
          ))}
        </select>
      </div>
      {seats && (
        <label className={cn("flex cursor-pointer items-start gap-2.5 rounded-lg bg-primary/10 px-3 py-2 text-sm", compact && "sm:order-first sm:basis-full")}>
          <input type="checkbox" required checked={seatsOk} onChange={(e) => setSeatsOk(e.target.checked)} className="mt-0.5 size-4 shrink-0 accent-primary" />
          <span><span className="font-medium">The driver will bring and install {seats}</span><span className="block text-muted-foreground">Check with them first: the rider is counting on it.</span></span>
        </label>
      )}
      <Button type="submit" disabled={pending || !driverId || (!!seats && !seatsOk)} className={cn(compact && "shrink-0")}>{pending && <Loader2 aria-hidden className="size-4 animate-spin" />}{label}</Button>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </form>
  );
}

/**
 * Admin or fleet: give a ride with no driver to one, or (`change`) move a ride to
 * another driver and car before it sets off.
 */
export function AssignDriverCard({ bookingId, candidates, urgent, scope = "admin", change = false, seats }: {
  bookingId: string; candidates: AssignCandidate[] | null; urgent: boolean; scope?: "admin" | "provider"; change?: boolean; seats?: string;
}) {
  const fleet = scope === "provider";
  return (
    // #assign: the Bookings list's "Assign" opens the ride here.
    <section id="assign" className={cn(card, "scroll-mt-24 target:ring-2 target:ring-ring", urgent && "ring-2 ring-destructive/40")}>
      <h2 className="text-[15px] font-semibold tracking-tight">{change ? "Change driver" : "Assign a driver"}</h2>
      {urgent && (
        <p className="mt-2 flex items-start gap-2 text-sm font-medium text-destructive">
          <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0" /> Pickup is soon and no driver has accepted.
        </p>
      )}
      <p className="mt-1 text-sm text-muted-foreground">
        {change
          ? `Move this ride to another ${fleet ? "of your drivers" : "driver"} before it sets off. Both drivers and the rider are emailed.`
          : "Drivers who are approved, have a matching car with valid papers, and aren't on another ride then. They get the ride as if they had accepted it, and the rider is emailed."}
      </p>
      {candidates === null ? (
        <p className="mt-4 text-sm text-muted-foreground">Couldn&apos;t load the drivers. Try again in a moment.</p>
      ) : candidates.length === 0 && !change ? (
        <p className="mt-4 text-sm text-muted-foreground">No driver has a car that fits this ride. Cancel and refund it, or ask a fleet to add one.</p>
      ) : (
        <AssignForm bookingId={bookingId} candidates={candidates} scope={scope} change={change} inputId="assign-driver" showFleet={!fleet} seats={seats} />
      )}
    </section>
  );
}

/** Fleet: open rides its drivers could take, each with a picker to give it to one of them. */
export function OpenJobsCard({ jobs: all }: { jobs: OpenJobItem[] }) {
  // Rides given out here leave the list at once, before the page reloads.
  const [given, setGiven] = useState<string[]>([]);
  const jobs = all.filter((j) => !given.includes(j.id));
  return (
    <section className={card}>
      <h2 className="text-[15px] font-semibold tracking-tight">Open rides</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Booked rides that no driver has taken yet, and that one of your drivers and cars fits. Give one to a driver, or let your drivers accept it themselves. The first driver or fleet to take a ride gets it.
      </p>
      {jobs.length === 0 ? (
        <p className="mt-4 text-sm text-muted-foreground">No open rides for your drivers right now. We email you when one is booked.</p>
      ) : (
        <ul className="mt-4 divide-y">
          {jobs.map((j) => (
            <li key={j.id} className="space-y-3 py-4 first:pt-0 last:pb-0">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <p className="text-sm font-semibold">{j.when}</p>
                <p className="text-sm"><span className="text-muted-foreground">Your share </span><span className="font-semibold tabular-nums">{j.share}</span></p>
              </div>
              <div className="text-sm">
                <p className="truncate">{j.pickup}</p>
                <p className="truncate text-muted-foreground">to {j.dropoff}</p>
                <p className="mt-1 text-xs text-muted-foreground">{j.meta} · {j.reference}</p>
              </div>
              <AssignForm bookingId={j.id} candidates={j.candidates} scope="provider" change={false} inputId={`open-${j.id}`} showFleet={false} compact seats={j.seats} onDone={() => setGiven((g) => [...g, j.id])} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** Admin: change a ride for a rider who called in. The time only moves until a driver accepts. */
export function EditBookingCard({ bookingId, zone, zoneLabel, date, time, canMoveTime, notes, passengerName, passengerPhone, scheduledAt }: {
  bookingId: string; zone: string; zoneLabel: string; date: string; time: string; canMoveTime: boolean;
  notes: string; passengerName: string; passengerPhone: string; scheduledAt: string;
}) {
  const { pending, error, go } = useAction();
  const [v, setV] = useState({ date, time, notes, passengerName, passengerPhone });
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setV({ ...v, [k]: e.target.value });
  const changed = v.date !== date || v.time !== time || v.notes !== notes || v.passengerName !== passengerName || v.passengerPhone !== passengerPhone;
  return (
    <section className={card}>
      <h2 className="text-[15px] font-semibold tracking-tight">Change booking</h2>
      <p className="mt-1 text-sm text-muted-foreground">For a rider who called in. The rider and driver see the change; it&apos;s recorded in the audit log.</p>
      <form
        className="mt-4 space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          go(() => editBooking(bookingId, { ...v, zone, ...(canMoveTime ? {} : { date: "", time: "" }) }, { scheduledAt, notes, passengerName, passengerPhone }), "Booking changed");
        }}
      >
        <fieldset disabled={!canMoveTime} className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="edit-date">Pickup date</Label>
            <Input id="edit-date" type="date" value={v.date} onChange={set("date")} required className="h-10" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="edit-time">Time ({zoneLabel})</Label>
            <Input id="edit-time" type="time" step={300} value={v.time} onChange={set("time")} required className="h-10" />
          </div>
          {!canMoveTime && <p className="col-span-2 text-xs text-muted-foreground">A driver has accepted, so the time can&apos;t move. Cancel and rebook to change it.</p>}
        </fieldset>
        <div className="space-y-1.5">
          <Label htmlFor="edit-notes">Note for the driver</Label>
          <Textarea id="edit-notes" rows={2} maxLength={500} value={v.notes} onChange={set("notes")} />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="edit-passenger">Passenger (if not the rider)</Label>
            <Input id="edit-passenger" maxLength={120} value={v.passengerName} onChange={set("passengerName")} className="h-10" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="edit-phone">Passenger phone</Label>
            <Input id="edit-phone" type="tel" maxLength={40} value={v.passengerPhone} onChange={set("passengerPhone")} className="h-10" />
          </div>
        </div>
        <Button type="submit" disabled={pending || !changed}>{pending && <Loader2 aria-hidden className="size-4 animate-spin" />}Save changes</Button>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      </form>
    </section>
  );
}

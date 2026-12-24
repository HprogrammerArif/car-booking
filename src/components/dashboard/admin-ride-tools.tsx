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
import { assignDriver, editBooking, type Result } from "@/lib/dashboards/actions";
import { cn } from "@/lib/utils";

const card = "rounded-2xl bg-card p-5 ring-1 ring-foreground/5 md:p-6";
const selectClass = "h-10 w-full rounded-lg border border-input bg-background px-2.5 text-sm shadow-xs outline-none hover:border-foreground/30 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

function useAction() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  const go = (fn: () => Promise<Result>, done: string) => {
    setError(undefined);
    start(async () => {
      const res = await fn();
      if (!res.ok) return setError(res.error);
      toast.success(done);
      router.refresh();
    });
  };
  return { pending, error, go };
}

/** Admin: choose a driver (and the car they'd use) for a ride still waiting for one. */
export function AssignDriverCard({ bookingId, candidates, urgent }: { bookingId: string; candidates: AssignCandidate[] | null; urgent: boolean }) {
  const { pending, error, go } = useAction();
  const free = candidates?.filter((c) => !c.busyWith) ?? [];
  const [choice, setChoice] = useState(free[0] ? `${free[0].driverId}:${free[0].vehicleId}` : "");
  const [driverId, vehicleId] = choice.split(":");
  return (
    <section className={cn(card, urgent && "ring-2 ring-destructive/40")}>
      <h2 className="text-[15px] font-semibold tracking-tight">Assign a driver</h2>
      {urgent && (
        <p className="mt-2 flex items-start gap-2 text-sm font-medium text-destructive">
          <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0" /> Pickup is soon and no driver has accepted.
        </p>
      )}
      <p className="mt-1 text-sm text-muted-foreground">Drivers who are approved, have a matching car with valid papers, and aren&apos;t on another ride then. They get the ride as if they had accepted it, and the rider is emailed.</p>
      {candidates === null ? (
        <p className="mt-4 text-sm text-muted-foreground">Couldn&apos;t load the drivers. Try again in a moment.</p>
      ) : candidates.length === 0 ? (
        <p className="mt-4 text-sm text-muted-foreground">No driver has a car that fits this ride. Cancel and refund it, or ask a fleet to add one.</p>
      ) : (
        <form className="mt-4 space-y-3" onSubmit={(e) => { e.preventDefault(); if (driverId) go(() => assignDriver(bookingId, driverId, vehicleId), "Driver assigned"); }}>
          <div className="space-y-1.5">
            <Label htmlFor="assign-driver">Driver and car</Label>
            <select id="assign-driver" className={selectClass} value={choice} onChange={(e) => setChoice(e.target.value)} required>
              {free.length === 0 && <option value="">Everyone is busy then</option>}
              {candidates.map((c) => (
                <option key={`${c.driverId}:${c.vehicleId}`} value={`${c.driverId}:${c.vehicleId}`} disabled={!!c.busyWith}>
                  {c.driverName}, {c.vehicle} ({c.licensePlate}) · {c.fleet}{c.busyWith ? ` · busy with ${c.busyWith}` : ""}
                </option>
              ))}
            </select>
          </div>
          <Button type="submit" disabled={pending || !driverId}>{pending && <Loader2 aria-hidden className="size-4 animate-spin" />}Assign driver</Button>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        </form>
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

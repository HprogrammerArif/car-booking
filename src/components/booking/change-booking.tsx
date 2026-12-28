"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Minus, Plus } from "lucide-react";
import { toast } from "sonner";
import { addDays, startOfDay } from "date-fns";
import { DatePicker } from "@/components/common/date-picker";
import { PhoneInput } from "@/components/common/phone-input";
import { TimePicker } from "@/components/common/time-picker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { changeBooking } from "@/lib/bookings/actions";
import { money } from "@/lib/format";
import { MAX_CHILD_SEATS, SEAT_TYPES, seatTotal, type SeatCounts, type SeatKey } from "@/lib/ride-extras";
import { StepButton } from "./step-button";

/**
 * Changes a ride before a driver takes it: the pickup time (rides booked ahead
 * only), the note for the driver, and who rides. `date` and `time` are the
 * current pickup on the pickup's clock; `zone` names that clock ("PST").
 * Child seats too, as long as the price stays the same: free seats, or
 * swapping one type for another when they have a fee.
 */
export function ChangeBooking({ id, date, time, zone, notes, passengerName, passengerPhone, passengers, seats, seatFeeCents }: {
  id: string;
  date?: string;
  time?: string;
  zone: string;
  notes: string | null;
  passengerName: string | null;
  passengerPhone: string | null;
  passengers: number;
  seats: SeatCounts;
  seatFeeCents: number;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const [forSomeone, setForSomeone] = useState(Boolean(passengerName));
  const [phone, setPhone] = useState(passengerPhone ?? "");
  const [counts, setCounts] = useState(seats);
  const [newDate, setNewDate] = useState(date);
  const [newTime, setNewTime] = useState(time);
  const booked = seatTotal(seats);
  const total = seatTotal(counts);
  // A fee was priced in at booking, so only the mix of seat types can change.
  const fixedCount = seatFeeCents > 0;
  const showSeats = !fixedCount || booked > 0;
  const seatMax = fixedCount ? booked : Math.min(MAX_CHILD_SEATS, passengers);
  const seatsChanged = SEAT_TYPES.some((t) => counts[t.key] !== seats[t.key]);
  const countOff = fixedCount && total !== booked;
  const setSeat = (key: SeatKey, value: number) => setCounts((c) => ({ ...c, [key]: value }));

  if (!open) return <Button variant="outline" onClick={() => setOpen(true)}>Change booking</Button>;
  // Only drawn once opened, so reading the clock here is fine. The API checks the exact limits.
  const today = startOfDay(new Date());

  function submit(form: FormData) {
    const text = (k: string) => String(form.get(k) ?? "");
    const moved = Boolean(date && time) && (newDate !== date || newTime !== time);
    start(async () => {
      const res = await changeBooking({
        id,
        ...(moved ? { date: newDate, time: newTime } : {}),
        notes: text("notes"),
        passenger: forSomeone ? { name: text("passengerName"), phone } : null,
        ...(seatsChanged ? { seats: counts } : {}),
      });
      if (!res.ok) { toast.error(res.error); return setError(res.error); }
      toast.success("Booking changed");
      setOpen(false);
      router.refresh();
    });
  }

  return (
    <form action={submit} className="w-full basis-full space-y-4 rounded-2xl border bg-card p-5 md:p-6">
      <div>
        <h2 className="text-lg font-semibold">Change booking</h2>
        <p className="mt-1 text-sm text-muted-foreground">You can change these until a driver accepts. The price stays the same.</p>
      </div>
      {date && time && (
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="change-date">Pickup date</Label>
            <DatePicker id="change-date" short min={today} max={addDays(today, 90)} value={newDate} onChange={setNewDate} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="change-time">Pickup time ({zone})</Label>
            <TimePicker id="change-time" value={newTime} onChange={setNewTime} onPickTomorrow={(t) => { setNewDate((d) => d && toDay(addDays(new Date(`${d}T12:00:00`), 1))); setNewTime(t); }} />
          </div>
        </div>
      )}
      <div className="space-y-1.5">
        <Label htmlFor="change-notes">Notes for your driver</Label>
        <Textarea id="change-notes" name="notes" rows={3} maxLength={500} placeholder="Gate code, terminal, luggage..." defaultValue={notes ?? ""} />
      </div>
      <div className="space-y-3 rounded-xl border p-3">
        <label className="flex cursor-pointer items-start gap-3 text-sm">
          <input type="checkbox" checked={forSomeone} onChange={(e) => setForSomeone(e.target.checked)} className="mt-0.5 size-4 accent-primary" />
          <span>
            <span className="font-medium">Someone else is riding</span>
            <span className="block text-muted-foreground">Your driver gets their name and number.</span>
          </span>
        </label>
        {forSomeone && (
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="change-passenger">Passenger&apos;s name</Label>
              <Input id="change-passenger" name="passengerName" autoComplete="off" required maxLength={120} defaultValue={passengerName ?? ""} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="change-phone">Their mobile</Label>
              <PhoneInput id="change-phone" value={phone} onChange={setPhone} />
            </div>
          </div>
        )}
      </div>
      {showSeats && (
        <fieldset className="space-y-2 rounded-xl border p-3">
          <legend className="px-1 text-sm font-medium">Child car seats</legend>
          {SEAT_TYPES.map((t) => {
            const value = counts[t.key];
            return (
              <div key={t.key} className="flex items-center justify-between gap-3">
                <div className="min-w-0 text-sm">
                  <p id={`change-${t.key}`}>{t.label}</p>
                  <p className="text-xs text-muted-foreground">{t.hint}</p>
                </div>
                <div className="flex shrink-0 items-center gap-1" role="group" aria-labelledby={`change-${t.key}`}>
                  <StepButton label={`Remove ${t.label.toLowerCase()}`} disabled={value <= 0} onClick={() => setSeat(t.key, value - 1)}><Minus className="size-3.5" /></StepButton>
                  <span className="w-6 text-center text-sm tabular-nums" aria-live="polite">{value}</span>
                  <StepButton label={`Add ${t.label.toLowerCase()}`} disabled={total >= seatMax} onClick={() => setSeat(t.key, value + 1)}><Plus className="size-3.5" /></StepButton>
                </div>
              </div>
            );
          })}
          <p className={countOff ? "text-xs text-destructive" : "text-xs text-muted-foreground"}>
            {fixedCount
              ? `Seats are ${money(seatFeeCents)} each and already in your price, so keep ${booked} in total. To add or remove one, cancel and book again.`
              : `Free of charge. Up to ${seatMax} for ${passengers} ${passengers === 1 ? "passenger" : "passengers"}; your driver brings them.`}
          </p>
        </fieldset>
      )}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={pending || countOff}>{pending ? "Saving..." : "Save changes"}</Button>
        <Button type="button" variant="ghost" disabled={pending} onClick={() => { setOpen(false); setError(undefined); setCounts(seats); }}>Keep as is</Button>
      </div>
    </form>
  );
}

/** A day as YYYY-MM-DD, as the date picker stores it. */
const toDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { PhoneInput } from "@/components/common/phone-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { changeBooking } from "@/lib/bookings/actions";

/**
 * Changes a ride before a driver takes it: the pickup time (rides booked ahead
 * only), the note for the driver, and who rides. `date` and `time` are the
 * current pickup on the pickup's clock; `zone` names that clock ("PST").
 */
export function ChangeBooking({ id, date, time, zone, notes, passengerName, passengerPhone }: {
  id: string;
  date?: string;
  time?: string;
  zone: string;
  notes: string | null;
  passengerName: string | null;
  passengerPhone: string | null;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const [forSomeone, setForSomeone] = useState(Boolean(passengerName));
  const [phone, setPhone] = useState(passengerPhone ?? "");

  if (!open) return <Button variant="outline" onClick={() => setOpen(true)}>Change booking</Button>;

  function submit(form: FormData) {
    const text = (k: string) => String(form.get(k) ?? "");
    const newDate = text("date"), newTime = text("time");
    const moved = Boolean(date && time) && (newDate !== date || newTime !== time);
    start(async () => {
      const res = await changeBooking({
        id,
        ...(moved ? { date: newDate, time: newTime } : {}),
        notes: text("notes"),
        passenger: forSomeone ? { name: text("passengerName"), phone } : null,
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
            <Input id="change-date" name="date" type="date" required defaultValue={date} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="change-time">Pickup time ({zone})</Label>
            <Input id="change-time" name="time" type="time" required step={300} defaultValue={time} />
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
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={pending}>{pending ? "Saving..." : "Save changes"}</Button>
        <Button type="button" variant="ghost" disabled={pending} onClick={() => { setOpen(false); setError(undefined); }}>Keep as is</Button>
      </div>
    </form>
  );
}

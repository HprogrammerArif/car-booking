"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cancelBooking } from "@/lib/bookings/actions";

/**
 * `refundNote` says what cancelling gives back, when the ride was paid online.
 * `rideBack`: the ride back booked with this ride, offered to cancel with it.
 */
export function CancelBooking({ id, refundNote, rideBack }: { id: string; refundNote?: string; rideBack?: { id: string; when: string } }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const [both, setBoth] = useState(true);

  if (!open) return <Button variant="outline" onClick={() => setOpen(true)}>Cancel ride</Button>;

  return (
    <div className="space-y-3 rounded-2xl border bg-card p-5">
      {refundNote && <p className="rounded-lg bg-muted px-3 py-2 text-sm">{refundNote}</p>}
      <div className="space-y-1.5">
        <Label htmlFor="cancel-reason">Why are you cancelling? (optional)</Label>
        <Textarea id="cancel-reason" rows={2} maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} />
      </div>
      {rideBack && (
        <label className="flex cursor-pointer items-start gap-3 rounded-lg border p-3 text-sm">
          <input type="checkbox" checked={both} onChange={(e) => setBoth(e.target.checked)} className="mt-0.5 size-4 accent-primary" />
          <span>
            <span className="font-medium">Also cancel my ride back</span>
            <span className="block text-muted-foreground">{rideBack.when}. Its refund follows the same rules.</span>
          </span>
        </label>
      )}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <Button
          variant="destructive" disabled={pending}
          onClick={() => start(async () => {
            const res = await cancelBooking(id, reason);
            if (!res.ok) { toast.error(res.error); return setError(res.error); }
            const withBack = rideBack && both;
            if (withBack) {
              const back = await cancelBooking(rideBack.id, reason);
              if (!back.ok) { toast.error(`Your ride was cancelled, but not the ride back: ${back.error}`); setOpen(false); return router.refresh(); }
            }
            toast.success(withBack ? "Both rides were cancelled" : refundNote ? "Your ride was cancelled. Your refund is on its way." : "Your ride was cancelled");
            setOpen(false);
            router.refresh();
          })}
        >
          {pending ? "Cancelling..." : rideBack && both ? "Yes, cancel both rides" : "Yes, cancel ride"}
        </Button>
        <Button variant="ghost" disabled={pending} onClick={() => setOpen(false)}>Keep ride</Button>
      </div>
    </div>
  );
}

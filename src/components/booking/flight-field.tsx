"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ExternalLink, Loader2, Plane } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { setFlightNumber } from "@/lib/bookings/actions";
import { flightStatusUrl, tidyFlight } from "@/lib/ride-extras";

/**
 * The ride's arrival flight on the rider's ride page, with a link to its live
 * status. `editable` until the ride starts: flights get rebooked.
 */
export function FlightField({ bookingId, flightNumber, editable }: { bookingId: string; flightNumber: string | null; editable: boolean }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(flightNumber ?? "");
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();

  if (!flightNumber && !editable) return null;

  const save = (next: string) => {
    setError(undefined);
    if (next.trim() && !tidyFlight(next)) return setError("Enter your flight number like AA 1234.");
    start(async () => {
      const res = await setFlightNumber(bookingId, next);
      if (!res.ok) { setError(res.error); toast.error(res.error); return; }
      toast.success(next.trim() ? "Flight saved. Your driver will see it." : "Flight removed");
      setEditing(false);
      router.refresh();
    });
  };

  return (
    <div className="flex gap-3">
      <Plane aria-hidden className="mt-0.5 size-4 shrink-0 text-brand-ink" />
      <div className="min-w-0 flex-1">
        <dt className="text-xs text-muted-foreground">Arrival flight</dt>
        {editing ? (
          <dd>
            <form className="mt-1 flex flex-wrap items-center gap-2" onSubmit={(e) => { e.preventDefault(); save(value); }}>
              <label htmlFor="ride-flight" className="sr-only">Arrival flight number</label>
              <Input
                id="ride-flight" value={value} onChange={(e) => setValue(e.target.value)} maxLength={12} autoFocus autoComplete="off" spellCheck={false}
                placeholder="e.g. AA 1234" aria-invalid={!!error} className="h-9 w-36 uppercase placeholder:normal-case"
              />
              <Button type="submit" size="sm" disabled={pending}>{pending && <Loader2 aria-hidden className="size-3.5 animate-spin" />}Save</Button>
              <Button type="button" size="sm" variant="ghost" disabled={pending} onClick={() => { setEditing(false); setValue(flightNumber ?? ""); setError(undefined); }}>Cancel</Button>
              {flightNumber && <Button type="button" size="sm" variant="ghost" className="text-muted-foreground" disabled={pending} onClick={() => save("")}>Remove</Button>}
            </form>
            {error && <p role="alert" className="mt-1 text-xs text-destructive">{error}</p>}
          </dd>
        ) : (
          <dd className="flex flex-wrap items-center gap-x-3 gap-y-1">
            {flightNumber ? (
              <>
                <span className="font-medium">{flightNumber}</span>
                <a href={flightStatusUrl(flightNumber)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs underline underline-offset-4">
                  Flight status<ExternalLink aria-hidden className="size-3" />
                </a>
              </>
            ) : (
              <span className="text-muted-foreground">Add it so your driver can follow your flight</span>
            )}
            {editable && (
              <button type="button" onClick={() => setEditing(true)} className="text-xs font-medium text-brand-ink underline underline-offset-4 print:hidden">
                {flightNumber ? "Change" : "Add flight"}
              </button>
            )}
          </dd>
        )}
      </div>
    </div>
  );
}

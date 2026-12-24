"use client";

import { useId, useState, useTransition } from "react";
import { toast } from "sonner";
import { setAvailability } from "@/lib/auth/account-actions";
import { cn } from "@/lib/utils";

/** A driver going on or off shift. Off, no new-job emails; the jobs list still works. */
export function AvailabilitySwitch({ on, emails }: { on: boolean; emails: boolean }) {
  const id = useId();
  const [value, setValue] = useState(on);
  // A refresh with a new value from the server wins.
  const [last, setLast] = useState(on);
  if (last !== on) {
    setLast(on);
    setValue(on);
  }
  const [pending, start] = useTransition();

  function toggle() {
    const next = !value;
    setValue(next);
    start(async () => {
      const res = await setAvailability(next);
      if (!res.ok) {
        setValue(!next);
        toast.error(res.error);
        return;
      }
      toast.success(next ? "You're available for jobs" : "You're off for now");
    });
  }

  const note = value
    ? emails
      ? "We email you when a job you can take is posted."
      : "Job emails are off in Account, so keep an eye on this list."
    : "No new-job emails until you switch back. You can still accept jobs here.";

  return (
    <div className="mb-4 flex items-center gap-3 rounded-2xl bg-card px-4 py-3 ring-1 ring-foreground/5">
      <button
        type="button" role="switch" aria-checked={value} aria-labelledby={`${id}-label`} aria-describedby={`${id}-note`}
        disabled={pending} onClick={toggle}
        className={cn(
          "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring/50 disabled:opacity-70",
          value ? "bg-primary" : "bg-foreground/15",
        )}
      >
        <span aria-hidden className={cn("size-5 rounded-full bg-background shadow-sm transition-transform", value ? "translate-x-[1.375rem]" : "translate-x-0.5")} />
      </button>
      <div className="min-w-0">
        <p id={`${id}-label`} className="text-sm font-medium">{value ? "Available for jobs" : "Not available"}</p>
        <p id={`${id}-note`} className="text-xs text-muted-foreground">{note}</p>
      </div>
    </div>
  );
}

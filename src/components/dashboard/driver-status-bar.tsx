"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Navigation } from "lucide-react";
import { toast } from "sonner";
import { runOp } from "@/lib/dashboards/actions";
import type { RowAction } from "@/lib/dashboards/types";
import { cn } from "@/lib/utils";

/** Keeps the phone's screen on while the driver is on a ride, where the browser allows it. */
function useKeepAwake(on: boolean) {
  useEffect(() => {
    if (!on || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let stopped = false;
    const take = async () => {
      try {
        lock = await navigator.wakeLock.request("screen");
        if (stopped) void lock.release();
      } catch {
        // Low battery mode or a hidden tab: the screen just sleeps as usual.
      }
    };
    // The lock ends when the driver leaves the tab; take it again when they're back.
    const onVisible = () => { if (document.visibilityState === "visible") void take(); };
    void take();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stopped = true;
      document.removeEventListener("visibilitychange", onVisible);
      void lock?.release();
    };
  }, [on]);
}

/**
 * Phones: the driver's next step as one big button pinned above the tab bar,
 * with directions beside it, so it works with one thumb in the car. Completing
 * the ride takes a second tap, so a stray touch can't end it.
 */
export function DriverStatusBar({ action, navigate, next, keepAwake }: {
  action?: RowAction;
  /** Directions to where the driver is headed now. */
  navigate?: string;
  /** "Pickup: LAX" — where the button's step happens. */
  next?: string;
  keepAwake: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [armed, setArmed] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useKeepAwake(keepAwake);
  useEffect(() => () => clearTimeout(timer.current), []);

  if (!action && !navigate) return null;
  const finishing = action?.op.kind === "job.status" && action.op.status === "COMPLETED";

  const press = () => {
    if (!action || action.disabled) return;
    if (finishing && !armed) {
      setArmed(true);
      timer.current = setTimeout(() => setArmed(false), 4000);
      return;
    }
    clearTimeout(timer.current);
    setArmed(false);
    start(async () => {
      const res = await runOp(action.op);
      if (!res.ok) return void toast.error(res.error);
      toast.success(finishing ? "Ride completed" : "Updated");
      router.refresh();
    });
  };

  return (
    <div data-sticky-cta className="sticky -bottom-4 z-20 -mx-4 -mb-4 border-t bg-background/95 px-4 pb-4 pt-3 backdrop-blur supports-[backdrop-filter]:bg-background/85 md:-mx-6 md:-mb-6 md:-bottom-6 lg:hidden">
      {next && <p className="mb-2 truncate text-xs text-muted-foreground">{next}</p>}
      <div className="flex gap-2">
        {navigate && (
          <a href={navigate} target="_blank" rel="noopener noreferrer" aria-label="Directions"
            className={cn("grid h-14 shrink-0 place-items-center rounded-2xl border bg-card font-medium", action ? "w-14" : "flex-1 grid-flow-col gap-2")}>
            <Navigation aria-hidden className="size-5" />{!action && "Directions"}
          </a>
        )}
        {action && (
          <button
            type="button" onClick={press} disabled={pending || !!action.disabled}
            className={cn(
              "flex h-14 flex-1 items-center justify-center gap-2 rounded-2xl text-base font-semibold transition-colors disabled:opacity-50",
              armed ? "bg-foreground text-background" : "bg-primary text-primary-foreground",
            )}
          >
            {pending && <Loader2 aria-hidden className="size-5 animate-spin" />}
            {armed ? "Tap again to complete" : action.label}
          </button>
        )}
      </div>
      {action?.disabled && <p className="mt-2 text-xs text-muted-foreground">{action.disabled}</p>}
    </div>
  );
}

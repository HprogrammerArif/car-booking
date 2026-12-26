"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Navigation } from "lucide-react";
import { toast } from "sonner";
import { reportLocation, runOp } from "@/lib/dashboards/actions";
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

type Sharing = "off" | "asking" | "on" | "denied" | "searching" | "unsupported";
/** Sends at most this often while moving; the server keeps one every 2 seconds. */
const SEND_EVERY_MS = 5000;
/** Standing still (waiting at the pickup), the phone reports nothing new: resend so the rider sees it's current. */
const HEARTBEAT_MS = 30_000;

/**
 * Shares the phone's position with the rider while the driver is on the way or
 * on the ride, for their live map. Stops when the ride no longer shares one.
 */
function useShareLocation(bookingId: string | undefined, on: boolean): Sharing {
  const [state, setState] = useState<Sharing>("asking");
  useEffect(() => {
    if (!on || !bookingId) return;
    if (!("geolocation" in navigator)) {
      const t = setTimeout(() => setState("unsupported"));
      return () => clearTimeout(t);
    }
    let lastSent = 0;
    let sending = false;
    let latest: GeolocationPosition | undefined;
    let watch: number | undefined;
    const send = async (pos: GeolocationPosition) => {
      if (sending) return;
      sending = true;
      lastSent = Date.now();
      const { latitude, longitude, heading, speed, accuracy } = pos.coords;
      // Phones give a heading only while moving; a parked car keeps the last one on the map.
      const moving = heading !== null && !Number.isNaN(heading) && (speed ?? 0) > 0.5;
      const res = await reportLocation(bookingId, { lat: latitude, lng: longitude, heading: moving ? Math.min(360, Math.max(0, heading)) : null, accuracy: Math.min(100_000, accuracy) });
      sending = false;
      if (res.stop) stop();
    };
    const stop = () => {
      if (watch !== undefined) navigator.geolocation.clearWatch(watch);
      watch = undefined;
      clearInterval(beat);
    };
    watch = navigator.geolocation.watchPosition(
      (pos) => {
        latest = pos;
        setState("on");
        if (Date.now() - lastSent >= SEND_EVERY_MS) void send(pos);
      },
      (err) => setState(err.code === err.PERMISSION_DENIED ? "denied" : "searching"),
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 20_000 },
    );
    const beat = setInterval(() => {
      if (latest && Date.now() - lastSent >= HEARTBEAT_MS && document.visibilityState === "visible") void send(latest);
    }, 5000);
    return stop;
  }, [bookingId, on]);
  return on ? state : "off";
}

const SHARING: Record<Exclude<Sharing, "off">, { text: string; tone: "ok" | "wait" | "warn" }> = {
  on: { text: "Sharing your location with the rider", tone: "ok" },
  asking: { text: "Allow location so the rider can see you coming", tone: "wait" },
  searching: { text: "Finding your location…", tone: "wait" },
  denied: { text: "Location is blocked. Allow it for this site in your browser settings so the rider can see you coming.", tone: "warn" },
  unsupported: { text: "This browser can't share your location with the rider.", tone: "warn" },
};

/**
 * Phones: the driver's next step as one big button pinned above the tab bar,
 * with directions beside it, so it works with one thumb in the car. Completing
 * the ride takes a second tap, so a stray touch can't end it.
 */
export function DriverStatusBar({ action, navigate, next, keepAwake, bookingId, shareLocation = false }: {
  action?: RowAction;
  /** The ride, to share the driver's position on. */
  bookingId?: string;
  /** On the way or on the ride: the rider sees the car move on their map. */
  shareLocation?: boolean;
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
  const sharing = useShareLocation(bookingId, shareLocation);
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
      {sharing !== "off" && (
        <p role="status" className={cn("mt-2 flex items-start gap-2 text-xs", SHARING[sharing].tone === "warn" ? "text-amber-700 dark:text-amber-400" : "text-muted-foreground")}>
          <span aria-hidden className={cn("mt-1 size-2 shrink-0 rounded-full", { ok: "bg-emerald-500", wait: "bg-muted-foreground/50", warn: "bg-amber-500" }[SHARING[sharing].tone])} />
          {SHARING[sharing].text}
        </p>
      )}
    </div>
  );
}

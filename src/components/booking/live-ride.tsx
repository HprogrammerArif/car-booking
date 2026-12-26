"use client";

import { createContext, useContext, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { BookingStatus, DriverLocation } from "@/lib/api/types";
import { liveRideUrl } from "@/lib/bookings/actions";

/** "live": the socket is open. "polling": it couldn't connect, so we check every few seconds. */
export type LiveState = "connecting" | "live" | "polling" | "off";

const LiveContext = createContext<LiveState>("off");
export const useLiveState = () => useContext(LiveContext);

const LocationContext = createContext<DriverLocation | null>(null);
/** Where the driver is now, while they're on the way or on the ride; null otherwise. */
export const useDriverLocation = () => useContext(LocationContext);
/** Statuses in which the driver's phone shares where it is (as the API). */
export const TRACKING: BookingStatus[] = ["DRIVER_EN_ROUTE", "DRIVER_ARRIVED", "IN_PROGRESS"];

/** The later of two positions. */
const newer = (a: DriverLocation | null | undefined, b: DriverLocation | null | undefined) =>
  !a ? b ?? null : !b ? a : Date.parse(b.at) > Date.parse(a.at) ? b : a;

/** Once a ride reaches one of these, nothing more changes on its page. */
const SETTLED: BookingStatus[] = ["COMPLETED", "PAID", "CANCELLED", "REFUNDED"];
const POLL_MS = 10_000;

/**
 * Keeps the ride page current without a reload. It holds a WebSocket to the
 * API, which says when the ride's status changes; the page then re-renders
 * on the server with the new status, driver, car and receipt. If the socket
 * can't connect, it falls back to checking every few seconds.
 */
export function LiveRide({ bookingId, status, location, children }: { bookingId: string; status: BookingStatus; location?: DriverLocation | null; children: React.ReactNode }) {
  const router = useRouter();
  const settled = SETTLED.includes(status);
  const [state, setState] = useState<LiveState>(settled ? "off" : "connecting");
  // Positions pushed over the socket between page renders.
  const [pushed, setPushed] = useState<DriverLocation | null>(null);
  const driverAt = TRACKING.includes(status) ? newer(location, pushed) : null;
  // The latest status the page was rendered with, read by the socket's handler.
  const shown = useRef(status);
  useEffect(() => { shown.current = status; }, [status]);

  useEffect(() => {
    if (settled) return;
    let ws: WebSocket | undefined;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let poll: ReturnType<typeof setInterval> | undefined;
    let failures = 0;
    let stopped = false;

    const refresh = () => { if (document.visibilityState === "visible") router.refresh(); };
    const startPolling = () => {
      setState("polling");
      poll ??= setInterval(refresh, POLL_MS);
    };
    const stopPolling = () => { clearInterval(poll); poll = undefined; };

    const open = async () => {
      if (stopped) return;
      const url = await liveRideUrl(bookingId);
      if (stopped) return;
      if (!url) return void fail();
      let opened = false;
      ws = new WebSocket(url);
      ws.onopen = () => {
        opened = true;
        failures = 0;
        stopPolling();
        setState("live");
        // Anything that changed while we were reconnecting.
        refresh();
      };
      ws.onmessage = (e) => {
        let msg: { type?: string; status?: BookingStatus; lat?: number; lng?: number; heading?: number | null; at?: string };
        try { msg = JSON.parse(String(e.data)); } catch { return; }
        if (msg.type === "status" && msg.status && msg.status !== shown.current) router.refresh();
        if (msg.type === "location" && typeof msg.lat === "number" && typeof msg.lng === "number" && msg.at) {
          setPushed({ lat: msg.lat, lng: msg.lng, heading: typeof msg.heading === "number" ? msg.heading : null, at: msg.at });
        }
      };
      ws.onclose = () => {
        if (stopped) return;
        if (opened) reconnect(500); // Servers close long-lived sockets; just reopen.
        else fail();
      };
    };
    const reconnect = (ms: number) => {
      clearTimeout(retry);
      retry = setTimeout(() => void open(), ms);
    };
    const fail = () => {
      failures += 1;
      // Two misses in a row: keep the page fresh by polling while we keep trying.
      if (failures >= 2) startPolling();
      reconnect(Math.min(30_000, 1000 * 2 ** failures));
    };

    // Coming back to the tab: catch up at once.
    const onVisible = () => { if (document.visibilityState === "visible") router.refresh(); };
    document.addEventListener("visibilitychange", onVisible);
    void open();
    return () => {
      stopped = true;
      clearTimeout(retry);
      stopPolling();
      document.removeEventListener("visibilitychange", onVisible);
      ws?.close();
    };
  }, [bookingId, settled, router]);

  return (
    <LiveContext.Provider value={settled ? "off" : state}>
      <LocationContext.Provider value={driverAt}>{children}</LocationContext.Provider>
    </LiveContext.Provider>
  );
}

/** The small "Live" pill next to the ride status heading. */
export function LiveBadge() {
  const state = useLiveState();
  if (state === "off") return null;
  const live = state === "live";
  return (
    <span
      role="status"
      className={
        live
          ? "inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-700 dark:text-emerald-400"
          : "inline-flex items-center gap-1.5 rounded-full border bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground"
      }
    >
      <span className="relative flex size-2">
        {live && <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-500 opacity-60 motion-reduce:hidden" />}
        <span className={live ? "relative inline-flex size-2 rounded-full bg-emerald-500" : "relative inline-flex size-2 rounded-full bg-muted-foreground/60"} />
      </span>
      {live ? "Live" : state === "polling" ? "Auto-updating" : "Connecting…"}
    </span>
  );
}

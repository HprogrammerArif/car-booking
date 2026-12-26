"use client";

import { useEffect, useState } from "react";
import { Clock } from "lucide-react";
import type { BookingStatus, DriverLocation } from "@/lib/api/types";
import { RouteMap } from "./route-map";
import { useDrivingRoute } from "./use-driving-route";
import { useDriverLocation } from "./live-ride";

type Pt = { lat: number; lng: number };

/** Re-route after the car has moved this far (km) or this long has passed, not on every update. */
const REROUTE_KM = 0.2;
const REROUTE_MS = 60_000;
/** Older than this, the position may be out of date (phone asleep, no signal). */
const STALE_MS = 2 * 60_000;

function km(a: Pt, b: Pt) {
  const rad = (d: number) => (d * Math.PI) / 180;
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

/** The time now, ticking every so often, for "updated 3 min ago". */
function useNow(everyMs: number) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), everyMs);
    return () => clearInterval(timer);
  }, [everyMs]);
  return now;
}

const mins = (n: number) => `${n} min`;

/**
 * The rider's live map while the driver is on the way or on the ride: the car
 * moving towards the pickup (then the drop-off), with the time to get there.
 * On the ride page the position comes over the live socket; the shared trip
 * page passes it in.
 */
export function LiveDriverMap({ status, pickup, dropoff, driverName, viewer = "rider", location: given }: {
  status: BookingStatus;
  pickup: Pt;
  /** None for rides by the hour. */
  dropoff?: Pt;
  driverName?: string | null;
  /** "guest": someone following a shared link. */
  viewer?: "rider" | "guest";
  location?: DriverLocation | null;
}) {
  const pushed = useDriverLocation();
  const location = given === undefined ? pushed : given;
  const now = useNow(15_000);
  const riding = status === "IN_PROGRESS";
  const target = riding ? dropoff : status === "DRIVER_EN_ROUTE" ? pickup : undefined;

  // Where the route is drawn from: moved on only every 200 m or minute, so Mapbox isn't asked every few seconds.
  const [anchor, setAnchor] = useState<{ pt: Pt; at: number } | null>(null);
  useEffect(() => {
    if (!location) return;
    const pt = { lat: location.lat, lng: location.lng };
    const t = setTimeout(() => setAnchor((a) => (!a || km(a.pt, pt) > REROUTE_KM || Date.now() - a.at > REROUTE_MS ? { pt, at: Date.now() } : a)));
    return () => clearTimeout(t);
  }, [location]);
  const route = useDrivingRoute(location && target ? anchor?.pt : undefined, location ? target : undefined);

  const first = driverName?.trim().split(/\s+/)[0] || "Your driver";
  const age = location ? now - Date.parse(location.at) : 0;
  const stale = !!location && age > STALE_MS;
  const eta = route && !stale ? Math.max(1, route.durationMinutes) : undefined;
  const headline = status === "DRIVER_ARRIVED"
    ? `${first} is at the pickup`
    : riding
      ? eta ? `About ${mins(eta)} to ${viewer === "rider" ? "your" : "the"} destination` : `On the way to ${viewer === "rider" ? "your" : "the"} destination`
      : eta ? `${first} is about ${mins(eta)} away` : `${first} is on the way`;

  return (
    <section className="space-y-3 rounded-2xl border bg-card p-5 md:p-6" aria-live="polite">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="text-lg font-semibold">{headline}</h2>
        {location && !stale && <span className="text-xs text-muted-foreground">Live location</span>}
      </div>
      <RouteMap
        pickup={riding ? undefined : pickup}
        destination={riding ? dropoff : undefined}
        geometry={route && target ? route.geometry : undefined}
        estimated={route?.estimated ?? false}
        driver={location ? { lat: location.lat, lng: location.lng, heading: location.heading } : undefined}
      />
      {!location && (
        <p className="text-sm text-muted-foreground">
          {first}&apos;s car shows on the map once their phone shares its location.
        </p>
      )}
      {stale && (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Clock aria-hidden className="size-4 shrink-0" />
          Location last updated {mins(Math.round(age / 60_000))} ago. {first} may be in an area with poor signal.
        </p>
      )}
    </section>
  );
}

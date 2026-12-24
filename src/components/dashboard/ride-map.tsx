"use client";

import { RouteMap } from "@/components/booking/route-map";
import { useDrivingRoute } from "@/components/booking/use-driving-route";

type Pt = { lat: number; lng: number };

/** A ride's pickup, drop-off and driving route. Hourly rides show the pickup only. */
export function RideMap({ pickup, dropoff }: { pickup: Pt; dropoff?: Pt }) {
  const route = useDrivingRoute(pickup, dropoff);
  return <RouteMap pickup={pickup} destination={dropoff} geometry={dropoff ? route?.geometry : undefined} estimated={route?.estimated ?? false} />;
}

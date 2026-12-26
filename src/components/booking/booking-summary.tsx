import { CalendarDays, MapPin, Navigation, Users } from "lucide-react";
import type { FareBreakdown, QuoteRoute } from "@/lib/api/types";
import { hoursLabel, tripLabel } from "@/lib/booking";
import { tripWhen } from "./trip-strip";
import { duration, miles, money } from "@/lib/format";
import type { BookingDraft } from "@/types";
import { RouteMap, type DroppedPlace } from "./route-map";
import { seatTotal, seatsLabel } from "@/lib/ride-extras";

const point = (lat?: number, lng?: number) => (lat !== undefined && lng !== undefined ? { lat, lng } : undefined);

/** The ride being booked, on a map. Route and price appear once they are known. */
export function BookingSummary({ draft, route, fare, editable, onDestinationChange }: {
  draft: BookingDraft;
  route?: QuoteRoute;
  fare?: { label: string; cents: number; breakdown?: FareBreakdown };
  /** Let the rider drag the route on the map (the vehicles step). */
  editable?: boolean;
  /** Set the drop-off from the map without leaving the page (the ride details step). */
  onDestinationChange?: (place: DroppedPlace) => void;
}) {
  const round = draft.tripType === "round-trip";
  return (
    <aside className="space-y-4 rounded-2xl border bg-card p-5">
      <RouteMap
        geometry={route?.geometry}
        via={route?.via ?? []}
        estimated={route?.estimated ?? false}
        pickup={point(draft.pickupLat, draft.pickupLng)}
        destination={point(draft.destinationLat, draft.destinationLng)}
        editable={editable}
        onDestinationChange={onDestinationChange}
      />
      <dl className="space-y-3 text-sm">
        <div className="flex gap-3"><MapPin className="mt-0.5 size-4 shrink-0 text-brand-ink" /><div><dt className="text-xs text-muted-foreground">Pickup</dt><dd>{draft.pickup || "—"}</dd></div></div>
        <div className="flex gap-3"><Navigation className="mt-0.5 size-4 shrink-0 text-brand-ink" /><div><dt className="text-xs text-muted-foreground">Destination</dt><dd>{draft.destination || (draft.tripType === "hourly" ? "Wherever you ask, by the hour" : "—")}</dd></div></div>
        <div className="flex gap-3"><CalendarDays className="mt-0.5 size-4 shrink-0 text-brand-ink" /><div><dt className="text-xs text-muted-foreground">{tripLabel(draft.tripType)}</dt><dd>{tripWhen(draft) ?? "Choose a date and time"}</dd></div></div>
        <div className="flex gap-3"><Users className="mt-0.5 size-4 shrink-0 text-brand-ink" /><div><dt className="text-xs text-muted-foreground">Group</dt><dd>{draft.passengers} {draft.passengers === 1 ? "passenger" : "passengers"} · {draft.bags ?? 0} {draft.bags === 1 ? "bag" : "bags"}{seatTotal(draft) > 0 && <span className="block text-muted-foreground">{seatsLabel(draft)}</span>}</dd></div></div>
      </dl>
      {route?.hours ? <div className="border-t pt-3 text-sm text-muted-foreground">By the hour · {hoursLabel(route.hours)}, going wherever you ask</div> : route && <div className="border-t pt-3 text-sm text-muted-foreground">{miles(route.distanceKm)} · about {duration(route.durationMinutes)}{round ? " each way" : ""}{route.via?.length ? ` · via ${route.via.length} ${route.via.length === 1 ? "stop" : "stops"}` : ""}</div>}
      {fare && (
        <div className="space-y-1 border-t pt-3 text-sm">
          <div className="flex justify-between"><span>{fare.label}{round ? " (round trip)" : ""}</span><span className="font-semibold">{money(fare.cents)}</span></div>
          {fare.breakdown && <FareParts parts={fare.breakdown} />}
          <p className="text-xs text-muted-foreground">Upfront price from Rezerve. It won&apos;t change after you book.</p>
        </div>
      )}
    </aside>
  );
}

/** Where the price comes from: base fare, distance, any top-up to the minimum fare, and child seats. */
function FareParts({ parts }: { parts: FareBreakdown }) {
  const round = parts.legs === 2;
  const km = miles(parts.distanceKm);
  const rows: [string, number][] =
    parts.hours && parts.hourlyRateCents
      ? [[`${hoursLabel(parts.hours)} × ${money(parts.hourlyRateCents)} an hour`, parts.hourlyCents ?? parts.totalCents - (parts.childSeatCents ?? 0)]]
      : parts.fixedRouteName && parts.fixedCents
        ? [[`Fixed price · ${parts.fixedRouteName}${round ? ", both ways" : ""}`, parts.fixedCents]]
        : [
            [round ? "Base fare, both ways" : "Base fare", parts.baseCents],
            [round ? `Distance, ${km} each way` : `Distance, ${km}`, parts.distanceCents],
            ...(parts.minimumTopUpCents > 0 ? [["Minimum fare top-up", parts.minimumTopUpCents] as [string, number]] : []),
          ];
  if (parts.childSeats && parts.childSeatCents !== undefined) {
    rows.push([`Child seats × ${parts.childSeats}`, parts.childSeatCents]);
  }
  return (
    <dl aria-label="Price breakdown" className="space-y-0.5 text-xs text-muted-foreground">
      {rows.map(([label, cents]) => (
        <div key={label} className="flex justify-between gap-4"><dt>{label}</dt><dd className="tabular-nums">{cents ? money(cents) : "Free"}</dd></div>
      ))}
    </dl>
  );
}

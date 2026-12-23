import { CalendarDays, MapPin, Navigation, Users } from "lucide-react";
import type { FareBreakdown, QuoteRoute } from "@/lib/api/types";
import { hoursLabel, tripLabel } from "@/lib/booking";
import { tripWhen } from "./trip-strip";
import { money } from "@/lib/format";
import type { BookingDraft } from "@/types";
import { RouteMap, type DroppedPlace } from "./route-map";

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
        <div className="flex gap-3"><Users className="mt-0.5 size-4 shrink-0 text-brand-ink" /><div><dt className="text-xs text-muted-foreground">Group</dt><dd>{draft.passengers} {draft.passengers === 1 ? "passenger" : "passengers"} · {draft.bags ?? 0} {draft.bags === 1 ? "bag" : "bags"}</dd></div></div>
      </dl>
      {route?.hours ? <div className="border-t pt-3 text-sm text-muted-foreground">By the hour · {hoursLabel(route.hours)}, going wherever you ask</div> : route && <div className="border-t pt-3 text-sm text-muted-foreground">{route.distanceKm} km · about {route.durationMinutes} min{round ? " each way" : ""}{route.via?.length ? ` · via ${route.via.length} ${route.via.length === 1 ? "stop" : "stops"}` : ""}</div>}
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

/** Where the price comes from: base fare, distance, and any top-up to the minimum fare. */
function FareParts({ parts }: { parts: FareBreakdown }) {
  const round = parts.legs === 2;
  if (parts.hours && parts.hourlyRateCents) {
    return (
      <dl aria-label="Price breakdown" className="text-xs text-muted-foreground">
        <div className="flex justify-between gap-4">
          <dt>{hoursLabel(parts.hours)} × {money(parts.hourlyRateCents)} an hour</dt>
          <dd className="tabular-nums">{money(parts.hourlyCents ?? parts.totalCents)}</dd>
        </div>
      </dl>
    );
  }
  if (parts.fixedRouteName && parts.fixedCents) {
    return (
      <dl aria-label="Price breakdown" className="text-xs text-muted-foreground">
        <div className="flex justify-between gap-4">
          <dt>Fixed price · {parts.fixedRouteName}{round ? ", both ways" : ""}</dt>
          <dd className="tabular-nums">{money(parts.fixedCents)}</dd>
        </div>
      </dl>
    );
  }
  const km = `${parts.distanceKm.toLocaleString("en-US", { maximumFractionDigits: 1 })} km`;
  const rows: [string, number][] = [
    [round ? "Base fare, both ways" : "Base fare", parts.baseCents],
    [round ? `Distance, ${km} each way` : `Distance, ${km}`, parts.distanceCents],
    ...(parts.minimumTopUpCents > 0 ? [["Minimum fare top-up", parts.minimumTopUpCents] as [string, number]] : []),
  ];
  return (
    <dl aria-label="Price breakdown" className="space-y-0.5 text-xs text-muted-foreground">
      {rows.map(([label, cents]) => (
        <div key={label} className="flex justify-between gap-4"><dt>{label}</dt><dd className="tabular-nums">{money(cents)}</dd></div>
      ))}
    </dl>
  );
}

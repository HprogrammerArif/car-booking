"use client";

import { useState } from "react";
import type { BookingDraft } from "@/types";
import type { HourlyOptions } from "@/lib/booking-options";
import type { SavedPlace } from "@/lib/api/types";
import { SavedPlacesProvider } from "./saved-places";
import { BookingSummary } from "./booking-summary";
import { QuickBookForm } from "./quick-book-form";
import type { DroppedPlace } from "./route-map";
import { useDrivingRoute } from "./use-driving-route";

/**
 * Step 1 of booking: the ride form beside a live map. Both share one draft, so
 * the map follows what the rider picks, and a pin dropped on the map fills in
 * the drop-off.
 */
export function BookRideStep({ initial, hourly, places = [] }: { initial: BookingDraft; hourly?: HourlyOptions | null; places?: SavedPlace[] }) {
  const [draft, setDraft] = useState(initial);
  const route = useDrivingRoute(
    { lat: draft.pickupLat, lng: draft.pickupLng },
    { lat: draft.destinationLat, lng: draft.destinationLng },
  );
  const setDestination = (p: DroppedPlace) =>
    setDraft((d) => ({ ...d, destination: p.address, destinationLat: p.lat, destinationLng: p.lng, via: undefined }));

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <div className="min-w-0">
        <h1 className="mb-4 text-2xl font-semibold tracking-tight md:text-3xl">Where are you going?</h1>
        <SavedPlacesProvider places={places}>
          <QuickBookForm draft={draft} onDraftChange={setDraft} submitLabel="Continue" hourly={hourly} />
        </SavedPlacesProvider>
      </div>
      <BookingSummary draft={draft} route={route} editable onDestinationChange={setDestination} />
    </div>
  );
}

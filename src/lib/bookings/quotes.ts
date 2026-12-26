import "server-only";
import { api } from "@/lib/api/server";
import type { QuoteResponse } from "@/lib/api/types";
import { apiTrip } from "@/lib/booking";
import { apiSeats, seatTotal } from "@/lib/ride-extras";
import type { BookingDraft } from "@/types";

/** A draft that can be priced (see canPrice): hourly bookings may have no drop-off. */
type Routed = BookingDraft & { pickupLat: number; pickupLng: number };

/**
 * Prices a drafted ride on the server: every class that fits, or just `categoryId`.
 * `heldForMs` is how long the prices last, measured on the server's clock, so a
 * phone with the wrong time still counts down right.
 */
export async function getQuotes(draft: Routed, categoryId?: string) {
  const { timing, tripType } = apiTrip(draft.tripType);
  const priced = await api<QuoteResponse>("/quotes", {
    method: "POST",
    auth: false,
    body: {
      pickup: { address: draft.pickup, lat: draft.pickupLat, lng: draft.pickupLng },
      ...(draft.destination && draft.destinationLat !== undefined && draft.destinationLng !== undefined && {
        dropoff: { address: draft.destination, lat: draft.destinationLat, lng: draft.destinationLng },
      }),
      ...(tripType === "HOURLY" && { hours: draft.hours }),
      timing,
      tripType,
      passengers: draft.passengers,
      luggage: draft.bags ?? 0,
      ...(seatTotal(draft) > 0 && { childSeats: apiSeats(draft) }),
      via: draft.via ?? [],
      ...(timing === "SCHEDULED" && { scheduledAt: draft.at }),
      ...(categoryId && { categoryId }),
    },
  });
  return { ...priced, heldForMs: Math.max(0, Date.parse(priced.expiresAt) - Date.now()) };
}


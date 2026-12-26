import "server-only";
import { ApiError } from "@/lib/api/server";
import { returnComplete, returnDefaults } from "@/lib/booking";
import { isAirportPickup } from "@/lib/ride-extras";
import { clockAt, pickupZone, zonedInstant, zoneName } from "@/lib/pickup-time";
import type { ReturnState } from "@/components/booking/return-ride";
import type { BookingDraft } from "@/types";
import { getQuotes } from "./quotes";

/** The ride back may start this long after the first ride is due to get there (as the API). */
const GAP_MINUTES = 15;
const SLOT_MS = 15 * 60_000;

const pad = (n: number) => String(n).padStart(2, "0");
const timeOf = (minutes: number) => `${pad(Math.floor(minutes / 60))}:${pad(Math.floor(minutes % 60))}`;

/**
 * Everything the review step needs about a ride back: its places (the ride's, swapped,
 * until the rider changes them), the earliest pickup, and a price once it's complete.
 * Null for rides that can't have one (hourly).
 */
export async function quoteReturn(
  draft: BookingDraft,
  ride: { durationMinutes: number; categoryId: string },
  now = new Date(),
): Promise<ReturnState | null> {
  if (draft.tripType === "hourly") return null;
  const value = draft.ret ? returnDefaults(draft, draft.ret) : undefined;
  const zone = pickupZone(value?.pickupLat ?? draft.destinationLat, value?.pickupLng ?? draft.destinationLng);

  // The first ride's drop-off time plus the gap, rounded up to the next pickup slot.
  const start = draft.tripType === "scheduled" && draft.at ? new Date(draft.at) : now;
  const soonest = new Date(Math.ceil((start.getTime() + (ride.durationMinutes + GAP_MINUTES) * 60_000) / SLOT_MS) * SLOT_MS);
  const clock = clockAt(zone, soonest);
  const earliest = {
    date: clock.date,
    time: timeOf(clock.minutes),
    text: soonest.toLocaleString("en-US", { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: zone }),
  };
  const base: ReturnState = {
    open: !!value, value, earliest, zoneLabel: zoneName(zone, soonest),
    airport: !!value && isAirportPickup(value.pickup, value.pickupCode),
  };
  if (!returnComplete(value)) return base;

  const at = zonedInstant(value.date, value.time, zone);
  if (at < soonest) return { ...base, problem: `Your ride back can start at ${earliest.text} at the earliest, 15 minutes after your first ride gets there. Pick a later time.` };
  try {
    const priced = await getQuotes({
      ...draft,
      pickupCode: value.pickupCode, pickup: value.pickup, pickupLat: value.pickupLat, pickupLng: value.pickupLng,
      destination: value.destination, destinationLat: value.destinationLat, destinationLng: value.destinationLng,
      tripType: "scheduled", at: at.toISOString(), via: [], ret: undefined,
    }, ride.categoryId);
    const quote = priced.quotes[0];
    if (!quote) return { ...base, problem: "This vehicle class can't take that ride back. Try other places, or book it as a separate ride." };
    return { ...base, quote: { quoteToken: quote.quoteToken, fareCents: quote.fareCents, heldForMs: priced.heldForMs, when: `Pickup ${at.toLocaleString("en-US", { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: zone })} ${zoneName(zone, at)}` } };
  } catch (error) {
    return { ...base, problem: error instanceof ApiError && error.status < 500 ? error.message : "We couldn't price the ride back right now. Please try again in a moment." };
  }
}

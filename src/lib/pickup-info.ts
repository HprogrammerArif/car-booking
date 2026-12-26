import { airportByCode, type Airport } from "./airports";

/** How pickups work, as admins set them: free waiting, and where to meet at each airport. */
export type PickupInfo = { airportWaitMinutes: number; standardWaitMinutes: number; airportNotes: Record<string, string> };

export const PICKUP_DEFAULTS: PickupInfo = { airportWaitMinutes: 60, standardWaitMinutes: 15, airportNotes: {} };

/** The airport a pickup is at: its code, one picked from the list ("Los Angeles International (LAX), ..."), or just "LAX". */
export function pickupAirport(address: string, code?: string | null): Airport | undefined {
  const typed = /^[A-Za-z]{3}$/.test(address.trim()) ? address.trim() : undefined;
  return airportByCode(code) ?? airportByCode(/\(([A-Z]{3})\)/.exec(address)?.[1]) ?? airportByCode(typed);
}

export function waitLength(minutes: number) {
  if (minutes % 60 === 0) return minutes === 60 ? "1 hour" : `${minutes / 60} hours`;
  return `${minutes} minutes`;
}

/**
 * What riders and drivers read about the pickup: how long the driver waits at
 * no extra cost, and the airport's meeting point. `from` is when the wait
 * starts: the landing (a flight is on the booking), the pickup time, or
 * either (the rider hasn't said yet).
 */
export function pickupTerms(info: PickupInfo, { airport, from, viewer }: {
  airport: boolean | Airport;
  from: "landing" | "pickup" | "either";
  viewer: "rider" | "driver";
}): { wait?: string; meet?: string } {
  const minutes = airport ? info.airportWaitMinutes : info.standardWaitMinutes;
  const meet = typeof airport === "object" ? info.airportNotes[airport.code] : undefined;
  if (!minutes) return { meet };
  const length = waitLength(minutes);
  const start = !airport || from === "pickup"
    ? `${viewer === "rider" ? "your" : "the"} pickup time`
    : from === "landing"
      ? `${viewer === "rider" ? "your" : "the"} flight lands`
      : "your flight lands (or your pickup time, if you don't add a flight)";
  const wait = viewer === "rider"
    ? `Your driver waits up to ${length} after ${start}, at no extra cost.`
    : `Wait up to ${length} after ${start}. It's included in the fare.`;
  return { wait, meet };
}

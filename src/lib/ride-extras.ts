/** Child car seats and arrival flights: shared by the booking flow and the dashboards. */

export type SeatKey = "infantSeats" | "toddlerSeats" | "boosterSeats";
export type SeatCounts = Record<SeatKey, number>;

/** Most child seats a ride can carry (the API's limit too). */
export const MAX_CHILD_SEATS = 3;

/** The three standard seat types, with the ages and weights parents check against. */
export const SEAT_TYPES: { key: SeatKey; api: "infant" | "toddler" | "booster"; label: string; hint: string }[] = [
  { key: "infantSeats", api: "infant", label: "Infant seat", hint: "Rear-facing, newborn to about 1 year (up to 22 lb)" },
  { key: "toddlerSeats", api: "toddler", label: "Toddler seat", hint: "Forward-facing, about 1 to 4 years (22 to 40 lb)" },
  { key: "boosterSeats", api: "booster", label: "Booster seat", hint: "About 4 to 8 years (40 to 80 lb)" },
];

export const NO_SEATS: SeatCounts = { infantSeats: 0, toddlerSeats: 0, boosterSeats: 0 };

export const seatTotal = (s: Partial<SeatCounts> | null | undefined) =>
  (s?.infantSeats ?? 0) + (s?.toddlerSeats ?? 0) + (s?.boosterSeats ?? 0);

/** "1 infant seat, 2 booster seats", or "" when none. */
export function seatsLabel(s: Partial<SeatCounts> | null | undefined) {
  return SEAT_TYPES.map((t) => [s?.[t.key] ?? 0, t.label.toLowerCase()] as const)
    .filter(([n]) => n > 0)
    .map(([n, noun]) => `${n} ${noun}${n === 1 ? "" : "s"}`)
    .join(", ");
}

/** The seats as the API's quote request takes them. */
export const apiSeats = (s: Partial<SeatCounts>) => ({ infant: s.infantSeats ?? 0, toddler: s.toddlerSeats ?? 0, booster: s.boosterSeats ?? 0 });

/**
 * A flight number tidied to "AA 1234", or null when it doesn't look like one:
 * a 2-character airline code (or a 3-letter one), 1 to 4 digits and an optional letter.
 */
export function tidyFlight(raw: string) {
  const v = raw.toUpperCase().replace(/[\s-]/g, "");
  const m = /^((?:[A-Z]\d|\d[A-Z])|[A-Z]{2,3}?)(\d{1,4}[A-Z]?)$/.exec(v);
  return m ? `${m[1]} ${m[2]}` : null;
}

/** Live arrival status for a flight, for drivers and support. */
export const flightStatusUrl = (flight: string) => `https://www.flightaware.com/live/flight/${encodeURIComponent(flight.replace(/\s/g, ""))}`;

/** Whether a pickup is an airport: one of ours, or an address that says so. */
export const isAirportPickup = (pickup: string, pickupCode?: string) => !!pickupCode || /\b(airport|international|terminal)\b/i.test(pickup);

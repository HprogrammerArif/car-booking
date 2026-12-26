import type { BookingDraft, ReturnDraft, TripType } from "@/types";
import { AIRPORTS, airportAddress, airportByCode } from "@/lib/airports";
import { MAX_CHILD_SEATS, seatTotal } from "@/lib/ride-extras";

/** How the ride form offers timing and direction. "one-way" is kept for older links and means a scheduled one-way ride. */
export const TRIP_TYPES: { value: TripType; label: string }[] = [
  { value: "scheduled", label: "Schedule" },
  { value: "immediate", label: "Ride now" },
  // Shown only while admins offer it (see getHourlyOptions).
  { value: "hourly", label: "Hourly" },
];

/** The API's timing and direction for a trip type. */
export function apiTrip(tripType: TripType) {
  return {
    timing: tripType === "immediate" ? ("IMMEDIATE" as const) : ("SCHEDULED" as const),
    tripType: tripType === "hourly" ? ("HOURLY" as const) : ("ONE_WAY" as const),
  };
}

export const tripLabel = (tripType: TripType) =>
  tripType === "immediate" ? "Ride now" : tripType === "hourly" ? "By the hour" : "Scheduled";

/** "4 hours". */
export const hoursLabel = (hours: number) => `${hours} ${hours === 1 ? "hour" : "hours"}`;

/** Child seat counts are left out of links when zero. */
const SEAT_PARAMS = new Set(["infantSeats", "toddlerSeats", "boosterSeats"]);

/** With an airport pickup, its address and coordinates aren't written: they come from `pickupCode`. */
const DERIVED = new Set(["pickup", "pickupLat", "pickupLng"]);

export function draftToParams(d: Partial<BookingDraft>) {
  const p = new URLSearchParams();
  Object.entries(d).forEach(([k, v]) => {
    if ((d.pickupCode && DERIVED.has(k)) || k === "via" || k === "ret" || ((k === "bags" || SEAT_PARAMS.has(k)) && !v)) return;
    if (v !== undefined && v !== "") p.set(k, String(v));
  });
  if (d.via?.length) p.set("via", viaToParam(d.via));
  if (d.ret) {
    p.set("back", "1");
    const r = d.ret;
    const put = (k: string, v: string | number | undefined) => { if (v !== undefined && v !== "") p.set(k, String(v)); };
    if (r.pickupCode) put("backFromCode", r.pickupCode);
    else { put("backFrom", r.pickup); put("backFromLat", r.pickupLat); put("backFromLng", r.pickupLng); }
    put("backTo", r.destination); put("backToLat", r.destinationLat); put("backToLng", r.destinationLng);
    put("backDate", r.date); put("backTime", r.time);
  }
  return p;
}

/** The ride back in a link (`back=1` and `back…` fields). Empty fields are filled from the ride (see returnDefaults). */
function returnFromParams(p: Params): ReturnDraft {
  const airport = airportByCode(p.get("backFromCode"));
  const date = p.get("backDate") ?? "";
  const time = p.get("backTime") ?? "";
  return {
    pickupCode: airport?.code,
    pickup: airport ? airportAddress(airport) : (p.get("backFrom") ?? "").slice(0, 300),
    pickupLat: airport ? airport.lat : coord(p.get("backFromLat"), 90),
    pickupLng: airport ? airport.lng : coord(p.get("backFromLng"), 180),
    destination: (p.get("backTo") ?? "").slice(0, 300),
    destinationLat: coord(p.get("backToLat"), 90),
    destinationLng: coord(p.get("backToLng"), 180),
    date: /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : "",
    time: /^\d{2}:\d{2}$/.test(time) ? time : "",
  };
}

/** A ride back with nothing changed yet: from the ride's drop-off back to its pickup. */
export function returnDefaults(d: BookingDraft, r: ReturnDraft): ReturnDraft {
  const fromAirport = AIRPORT_AT(d.destinationLat, d.destinationLng);
  return {
    ...r,
    ...(r.pickupLat === undefined && d.destinationLat !== undefined && {
      pickupCode: fromAirport?.code, pickup: d.destination, pickupLat: d.destinationLat, pickupLng: d.destinationLng,
    }),
    ...(r.destinationLat === undefined && d.pickupLat !== undefined && {
      destination: d.pickup, destinationLat: d.pickupLat, destinationLng: d.pickupLng,
    }),
  };
}

/** Whether the ride back has both places and a time, so it can be priced. */
export const returnComplete = (r?: ReturnDraft): r is ReturnDraft & { pickupLat: number; pickupLng: number; destinationLat: number; destinationLng: number } =>
  !!r && r.pickupLat !== undefined && r.pickupLng !== undefined && r.destinationLat !== undefined && r.destinationLng !== undefined && !!r.date && !!r.time;

/** One of our airports at exactly these coordinates (a place picked from the airport list). */
const AIRPORT_AT = (lat?: number, lng?: number) => AIRPORTS.find((a) => a.lat === lat && a.lng === lng);

/** Stops as `lat,lng;lat,lng`, rounded to about a metre. */
export const viaToParam = (via: { lat: number; lng: number }[]) =>
  via.map((v) => `${v.lat.toFixed(5)},${v.lng.toFixed(5)}`).join(";");

function viaFromParam(raw: string | null) {
  if (!raw) return undefined;
  const points = raw.split(";").slice(0, MAX_VIA).map((pair) => {
    const [lat, lng] = pair.split(",");
    const la = coord(lat ?? null, 90);
    const ln = coord(lng ?? null, 180);
    return la === undefined || ln === undefined ? null : { lat: la, lng: ln };
  });
  return points.length && points.every(Boolean) ? (points as { lat: number; lng: number }[]) : undefined;
}

type Params = { get(name: string): string | null };

/** The largest vehicle class seats 8. */
export const MAX_PASSENGERS = 8;
/** The van takes 8 bags; a little headroom for oversized groups to see "no class fits". */
export const MAX_BAGS = 10;
/** Stops a rider can drag the route through. */
export const MAX_VIA = 3;

const TRIP_VALUES: TripType[] = ["immediate", "scheduled", "one-way", "hourly"];
const isTripType = (v: string | null): v is TripType => TRIP_VALUES.includes(v as TripType);
const isCategoryId = (v: string | null): v is string => !!v && /^[a-z][a-z0-9-]{1,31}$/.test(v);

const isIso = (v: string | null) => !!v && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/.test(v) && !Number.isNaN(Date.parse(v));

function coord(raw: string | null, limit: number) {
  if (raw === null || raw === "") return undefined;
  const n = Number(raw);
  return Number.isFinite(n) && Math.abs(n) <= limit ? n : undefined;
}

/** Reads a draft from the URL. Anything unknown or out of range falls back to a safe default. */
export function draftFromParams(p: Params): BookingDraft {
  const tripType = p.get("tripType");
  const categoryId = p.get("categoryId");
  const date = p.get("date") ?? "";
  const time = p.get("time") ?? "";
  const passengers = Math.trunc(Number(p.get("passengers") ?? 1));
  const bags = Math.trunc(Number(p.get("bags") ?? 0));
  const hours = Math.trunc(Number(p.get("hours") ?? 0));
  // An airport pickup comes from its code (the address and coordinates are ours, not the URL's);
  // any other pickup is an address with its coordinates, read like the destination.
  const airport = airportByCode(p.get("pickupCode"));
  return {
    pickupCode: airport?.code,
    pickup: airport ? airportAddress(airport) : (p.get("pickup") ?? "").slice(0, 300),
    pickupLat: airport ? airport.lat : coord(p.get("pickupLat"), 90),
    pickupLng: airport ? airport.lng : coord(p.get("pickupLng"), 180),
    destination: (p.get("destination") ?? "").slice(0, 300),
    destinationLat: coord(p.get("destinationLat"), 90),
    destinationLng: coord(p.get("destinationLng"), 180),
    date: /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : "",
    time: /^\d{2}:\d{2}$/.test(time) ? time : "12:00",
    at: isIso(p.get("at")) ? p.get("at")! : undefined,
    tripType: isTripType(tripType) ? (tripType === "one-way" ? "scheduled" : tripType) : "scheduled",
    // Older "round-trip" links now book the ride with a ride back.
    ret: p.get("back") === "1" || tripType === "round-trip" ? returnFromParams(p) : undefined,
    passengers: Number.isFinite(passengers) ? Math.min(Math.max(passengers, 1), MAX_PASSENGERS) : 1,
    bags: Number.isFinite(bags) ? Math.min(Math.max(bags, 0), MAX_BAGS) : 0,
    via: viaFromParam(p.get("via")),
    categoryId: isCategoryId(categoryId) ? categoryId : undefined,
    hours: Number.isFinite(hours) && hours >= 1 && hours <= 24 ? hours : undefined,
    ...seatsFromParams(p),
  };
}

/** Child seats from a link: each 0 to 3, at most 3 in all, and never more than the passengers. */
function seatsFromParams(p: Params) {
  const read = (k: string) => { const n = Math.trunc(Number(p.get(k) ?? 0)); return Number.isFinite(n) ? Math.min(Math.max(n, 0), MAX_CHILD_SEATS) : 0; };
  const s = { infantSeats: read("infantSeats"), toddlerSeats: read("toddlerSeats"), boosterSeats: read("boosterSeats") };
  const passengers = Math.min(Math.max(Math.trunc(Number(p.get("passengers") ?? 1)) || 1, 1), MAX_PASSENGERS);
  return seatTotal(s) <= Math.min(MAX_CHILD_SEATS, passengers) ? s : {};
}

/** Whether a draft has both places with coordinates, so it can be priced. */
export function hasRoute(d: BookingDraft): d is BookingDraft & { pickupLat: number; pickupLng: number; destinationLat: number; destinationLng: number } {
  return d.pickupLat !== undefined && d.pickupLng !== undefined && d.destinationLat !== undefined && d.destinationLng !== undefined && !!d.pickup && !!d.destination;
}

/** Whether a draft can be priced: a route, or for hourly bookings a pickup and the hours (the drop-off is optional). */
export function canPrice(d: BookingDraft): d is BookingDraft & { pickupLat: number; pickupLng: number } {
  if (d.tripType === "hourly") return d.pickupLat !== undefined && d.pickupLng !== undefined && !!d.pickup && !!d.hours;
  return hasRoute(d);
}

/** Adapts Next's `searchParams` record to the `get()` shape `draftFromParams` expects. */
export function paramsFromRecord(r: Record<string, string | string[] | undefined>): Params {
  return { get: (name) => { const v = r[name]; return Array.isArray(v) ? (v[0] ?? null) : (v ?? null); } };
}

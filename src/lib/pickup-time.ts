import tzlookup from "@photostructure/tz-lookup";

/**
 * Pickup times are wall-clock times at the pickup, whoever books or views them:
 * "12:00 PM" for a pickup in New York means noon in New York, for a rider booking
 * from California and for the driver in New York alike.
 */

/** For a ride without coordinates: the zone of the airports Rezerve serves. */
const FALLBACK_ZONE = "America/Los_Angeles";

/** The IANA time zone at a pickup, e.g. "America/New_York". */
export function pickupZone(lat?: number | null, lng?: number | null): string {
  if (typeof lat !== "number" || typeof lng !== "number" || !Number.isFinite(lat) || !Number.isFinite(lng)) return FALLBACK_ZONE;
  try {
    return tzlookup(lat, lng);
  } catch {
    return FALLBACK_ZONE;
  }
}

const pad = (n: number) => String(n).padStart(2, "0");

/** What a clock in `zone` shows at instant `d`. */
function clockIn(d: Date, zone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: zone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit",
  }).formatToParts(d);
  const get = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find((p) => p.type === type)?.value);
  return { year: get("year"), month: get("month"), day: get("day"), hour: get("hour"), minute: get("minute"), second: get("second") };
}

/** The instant a clock in `zone` shows `date` ("YYYY-MM-DD") at `time` ("HH:mm"). */
export function zonedInstant(date: string, time: string, zone: string): Date {
  const [y, m, d] = date.split("-").map(Number);
  const [h, min] = time.split(":").map(Number);
  const wanted = Date.UTC(y, m - 1, d, h, min);
  // Start from the same digits in UTC and correct by the zone's offset; the second pass settles DST changes.
  let t = wanted;
  for (let i = 0; i < 2; i++) {
    const c = clockIn(new Date(t), zone);
    t += wanted - Date.UTC(c.year, c.month - 1, c.day, c.hour, c.minute, c.second);
  }
  return new Date(t);
}

/** The date ("YYYY-MM-DD") and minutes past midnight that a clock in `zone` shows at `at`. */
export function clockAt(zone: string, at = new Date()) {
  const c = clockIn(at, zone);
  return { date: `${c.year}-${pad(c.month)}-${pad(c.day)}`, minutes: c.hour * 60 + c.minute + c.second / 60 };
}

/** The zone's short name at `at`, e.g. "PST" or "EDT". */
export function zoneName(zone: string, at = new Date()) {
  return new Intl.DateTimeFormat("en-US", { timeZone: zone, timeZoneName: "short" }).formatToParts(at).find((p) => p.type === "timeZoneName")?.value ?? zone;
}

/** "Mon, Dec 1 · 8:30 AM PST": a pickup time on the pickup's clock, with its zone. */
export function pickupWhen(iso: string, lat?: number | null, lng?: number | null) {
  const zone = pickupZone(lat, lng);
  const d = new Date(iso);
  const date = d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: zone });
  const time = d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: zone });
  return `${date} · ${time} ${zoneName(zone, d)}`;
}

import { cacheLife, cacheTag } from "next/cache";
import { apiServerUrl } from "@/lib/api/tokens";
import { CATALOG_TAG } from "@/lib/catalog-shared";

/** Hourly bookings as admins set them up: the hours a rider may book, and each class's hourly rate. */
export type HourlyOptions = { minHours: number; maxHours: number; classes: { id: string; name: string; hourlyRateCents: number }[] };

/**
 * What each child car seat adds to the fare, in cents (0: free). Cached with
 * the vehicle classes; saving the fee expires it.
 */
export async function getChildSeatFee(): Promise<number> {
  "use cache";
  cacheTag(CATALOG_TAG);
  cacheLife("hours");
  try {
    const res = await fetch(new URL("/booking-options", apiServerUrl()), { headers: { accept: "application/json" } });
    if (!res.ok) return 0;
    const { childSeats } = (await res.json()) as { childSeats?: { feeCents: number } };
    return childSeats?.feeCents ?? 0;
  } catch {
    return 0;
  }
}

/**
 * Whether the booking form offers "By the hour", and how. Null while it's off
 * (or no class has an hourly rate, or the API predates it). Cached with the
 * vehicle classes; saving the settings or a rate expires it.
 */
export async function getHourlyOptions(): Promise<HourlyOptions | null> {
  "use cache";
  cacheTag(CATALOG_TAG);
  cacheLife("hours");
  try {
    const res = await fetch(new URL("/booking-options", apiServerUrl()), { headers: { accept: "application/json" } });
    if (!res.ok) return null;
    const { hourly } = (await res.json()) as { hourly?: HourlyOptions & { enabled: boolean } };
    return hourly?.enabled ? { minHours: hourly.minHours, maxHours: hourly.maxHours, classes: hourly.classes } : null;
  } catch {
    return null;
  }
}

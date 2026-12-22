import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { apiServerUrl, apiUrl } from "@/lib/api/tokens";
import type { Category } from "@/lib/api/types";
import { VEHICLE_CATEGORIES } from "@/lib/mock/vehicle-categories";
import type { VehicleCategory } from "@/types";
import { CATALOG_TAG } from "./catalog-shared";

const FALLBACK_IMAGE = "/vehicles/comfort.jpg";

/** A photo URL the browser can load: the API's /media/… paths become absolute. */
export function absoluteMediaUrl(url: string | null | undefined) {
  if (!url) return null;
  return /^https?:\/\//.test(url) ? url : new URL(url, apiUrl()).toString();
}

/**
 * Turns an API class into what the website shows. Anything an admin hasn't set
 * yet (photo, alt text, credit, wait time, examples) comes from the built-in
 * class with the same id, so the six standard classes look right out of the box.
 */
export function toVehicleCategory(c: Category): VehicleCategory {
  const builtIn = VEHICLE_CATEGORIES.find((b) => b.id === c.id);
  const uploaded = absoluteMediaUrl(c.imageUrl);
  return {
    id: c.id,
    name: c.name,
    description: c.description || builtIn?.description || "",
    passengers: c.passengers,
    luggage: c.luggage,
    baseFare: c.baseFareCents / 100,
    perKm: (c.perKmBandCents[0] ?? 0) / 100,
    examples: c.examples || builtIn?.examples || "",
    // Only an arrival time the admin set: a made-up default would read as a promise.
    eta: c.etaLabel || "",
    image: uploaded ?? builtIn?.image ?? FALLBACK_IMAGE,
    imageAlt: c.imageAlt || (uploaded ? "" : builtIn?.imageAlt ?? ""),
    // A new photo drops the built-in Unsplash credit unless the admin adds one.
    photoCredit: c.photoCredit ? { label: c.photoCredit } : uploaded ? null : builtIn?.photoCredit ?? null,
  };
}

/**
 * Active vehicle classes for the public site, as admins set them in the
 * dashboard. Cached; saving a class expires it. Falls back to the built-in
 * list if the API can't be reached, so the page never breaks.
 */
export async function getFleet(): Promise<VehicleCategory[]> {
  "use cache";
  cacheTag(CATALOG_TAG);
  cacheLife("hours");
  try {
    const res = await fetch(new URL("/vehicle-categories", apiServerUrl()), { headers: { accept: "application/json" } });
    if (!res.ok) return VEHICLE_CATEGORIES;
    const rows = (await res.json()) as Category[];
    return rows.length ? rows.map(toVehicleCategory) : VEHICLE_CATEGORIES;
  } catch {
    return VEHICLE_CATEGORIES;
  }
}

import { cacheLife, cacheTag } from "next/cache";
import { apiServerUrl } from "@/lib/api/tokens";
import type { FixedRoute } from "@/lib/api/types";
import { CATALOG_TAG } from "@/lib/catalog-shared";

/**
 * Fixed airport prices for the public site. Cached with the vehicle classes
 * (saving a route in the dashboard expires both); none if the API can't be
 * reached, so the page never breaks.
 */
export async function getFixedRoutes(): Promise<FixedRoute[]> {
  "use cache";
  cacheTag(CATALOG_TAG);
  cacheLife("hours");
  try {
    const res = await fetch(new URL("/fixed-routes", apiServerUrl()), { headers: { accept: "application/json" } });
    return res.ok ? ((await res.json()) as FixedRoute[]) : [];
  } catch {
    return [];
  }
}

import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { apiServerUrl } from "@/lib/api/tokens";
import { TRUST_FACTS } from "@/lib/mock/content";
import { SITE_CONTENT_TAG } from "./site-content-tag";

/**
 * The facts that scroll under the home page hero, as set in the admin dashboard.
 * Falls back to the built-in list when none are set or the API can't be reached.
 * Cached; saving in the dashboard expires it (see updateTrustFacts).
 */
export async function getTrustFacts(): Promise<readonly string[]> {
  "use cache";
  cacheTag(SITE_CONTENT_TAG);
  cacheLife("hours");
  try {
    const res = await fetch(new URL("/site/content", apiServerUrl()), { headers: { accept: "application/json" } });
    if (!res.ok) return TRUST_FACTS;
    const body = (await res.json()) as { trustFacts?: unknown };
    const facts = Array.isArray(body.trustFacts) ? body.trustFacts.filter((f): f is string => typeof f === "string" && f.trim() !== "") : [];
    return facts.length ? facts : TRUST_FACTS;
  } catch {
    return TRUST_FACTS;
  }
}

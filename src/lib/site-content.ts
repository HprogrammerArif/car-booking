import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { apiServerUrl } from "@/lib/api/tokens";
import { isSavedAccent, type SavedAccent } from "@/lib/accent";
import { TRUST_FACTS } from "@/lib/mock/content";
import { SITE_CONTENT_TAG } from "./site-content-tag";

type SiteContent = { trustFacts: string[]; accentColor: SavedAccent | null };

/**
 * What admins set for the public website in the dashboard (Settings → Site content).
 * Cached; saving in the dashboard expires it (see updateTrustFacts, updateAccentColor).
 * When the API can't be reached, the built-in content: an empty list and no colour.
 */
async function getSiteContent(): Promise<SiteContent> {
  "use cache";
  cacheTag(SITE_CONTENT_TAG);
  cacheLife("hours");
  try {
    // Every page waits for this (the colour is in the root layout), so don't wait long.
    const res = await fetch(new URL("/site/content", apiServerUrl()), { headers: { accept: "application/json" }, signal: AbortSignal.timeout(5000) });
    if (!res.ok) return { trustFacts: [], accentColor: null };
    const body = (await res.json()) as { trustFacts?: unknown; accentColor?: unknown };
    const facts = Array.isArray(body.trustFacts) ? body.trustFacts.filter((f): f is string => typeof f === "string" && f.trim() !== "") : [];
    return { trustFacts: facts, accentColor: isSavedAccent(body.accentColor) ? body.accentColor : null };
  } catch {
    return { trustFacts: [], accentColor: null };
  }
}

/** The facts that scroll under the home page hero, or the built-in list when none are set. */
export async function getTrustFacts(): Promise<readonly string[]> {
  const { trustFacts } = await getSiteContent();
  return trustFacts.length ? trustFacts : TRUST_FACTS;
}

/** The highlight colour for every page. Null: the built-in green. */
export async function getAccentColor(): Promise<SavedAccent | null> {
  return (await getSiteContent()).accentColor;
}

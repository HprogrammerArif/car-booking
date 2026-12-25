/**
 * Visitor stats (Umami, self-hosted, no cookies). Everything here is a no-op until
 * NEXT_PUBLIC_UMAMI_WEBSITE_ID is set at build time and the script has loaded.
 *
 * Page addresses are sent without their query string (it holds pickup addresses)
 * and with record ids replaced, so `/rides/cm4…` is counted as `/rides/:id`.
 */
export const UMAMI_WEBSITE_ID = process.env.NEXT_PUBLIC_UMAMI_WEBSITE_ID || "";
/** Where the site serves Umami's script and collector from (next.config.ts rewrites it to Umami). */
export const UMAMI_PATH = "/rzv";

/** Areas whose visits aren't counted: signed-in staff and partner dashboards. */
const UNTRACKED = [/^\/dashboard(\/|$)/];

type Payload = Record<string, unknown>;
type Umami = { track: (payload: (props: Payload) => Payload) => Promise<unknown> };
declare global {
  interface Window {
    umami?: Umami;
  }
}

/** True for a path segment that is a record id or a booking reference rather than a page name. */
const isId = (segment: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(segment) // uuid
  || /^(rzv|drp)-[a-z0-9-]+$/i.test(segment) // booking reference
  || (segment.length >= 20 && /\d/.test(segment) && /^[a-z0-9_-]+$/i.test(segment)); // cuid and similar

/** The path as it's counted: ids replaced by `:id`, no trailing slash. `null` when it isn't counted. */
export function countedPath(pathname: string): string | null {
  if (UNTRACKED.some((re) => re.test(pathname))) return null;
  const path = pathname.split("/").map((s) => (s && isId(s) ? ":id" : s)).join("/");
  return path.length > 1 ? path.replace(/\/+$/, "") : "/";
}

function send(extra: Payload) {
  const umami = typeof window === "undefined" ? undefined : window.umami;
  const url = countedPath(window?.location?.pathname ?? "/");
  if (!umami || !url) return;
  void umami
    .track((props) => ({
      ...props,
      url,
      // Titles of id pages can name the booking; keep only the site name there.
      ...(url.includes(":id") ? { title: "" } : {}),
      ...extra,
    }))
    .catch(() => undefined);
}

/** Counts a view of the current page. */
export const trackPageView = () => send({});

/** Records a step people take, e.g. "Search" or "Booked". */
export const trackEvent = (name: string, data?: Record<string, string | number | boolean>) =>
  send({ name, ...(data ? { data } : {}) });

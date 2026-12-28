/**
 * The website's highlight colours, picked in the admin dashboard (Settings → Site content).
 * "default" is the built-in green; each other one has a theme in globals.css under
 * `[data-accent="<id>"]`, which the root layout puts on <html>.
 */
export const ACCENTS = [
  { id: "default", name: "Green", note: "The colour the site was built with", light: "#aeec46", dark: "#aeec46" },
  { id: "royal-purple", name: "Royal purple", note: "Deep purple on light pages, brighter on dark ones", light: "#7137b6", dark: "#9964e5" },
] as const;

export type Accent = (typeof ACCENTS)[number]["id"];
/** A colour the API can store: anything but the default. */
export type SavedAccent = Exclude<Accent, "default">;

export const isSavedAccent = (v: unknown): v is SavedAccent =>
  typeof v === "string" && v !== "default" && ACCENTS.some((a) => a.id === v);

/** The route line on maps, which take a hex colour rather than a CSS variable. */
const MAP_ROUTE: Record<Accent, { line: string; casing: string }> = {
  default: { line: "#a3e635", casing: "#1a2e05" },
  "royal-purple": { line: "#9964e5", casing: "#24104a" },
};

/** In the browser: the route colours for the page's highlight colour. */
export function mapRouteColors() {
  const id = typeof document === "undefined" ? undefined : document.documentElement.dataset.accent;
  return MAP_ROUTE[isSavedAccent(id) ? id : "default"];
}

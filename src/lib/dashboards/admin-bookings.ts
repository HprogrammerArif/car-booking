/**
 * The admin's Bookings page: its tabs, filters and sorts, and how they map to
 * the page's link (so a view can be bookmarked or shared) and to the API's
 * query. Used by the page, its server actions and the CSV export.
 */
import { AIRPORTS } from "@/lib/airports";
import type { BookingStatus } from "@/lib/api/types";
import { BOOKING_STATUS } from "@/lib/format";
import type { WorkItem } from "./types";

export type Option = { value: string; label: string };
/** What the server sends the admin's Bookings page. */
export type AdminBookingsData = {
  /** The first page of the default view (Upcoming, soonest pickup first). */
  items: WorkItem[]; nextCursor: string | null; counts: BookingCounts | null;
  classes: Option[]; fleets: Option[]; drivers: Option[];
};

export const TABS = [
  { id: "needs-driver", label: "Needs a driver" },
  { id: "overdue", label: "Overdue" },
  { id: "today", label: "Today" },
  { id: "upcoming", label: "Upcoming" },
  { id: "live", label: "In progress" },
  { id: "done", label: "Completed" },
  { id: "cancelled", label: "Cancelled & refunded" },
  { id: "all", label: "All" },
] as const;
export type TabId = (typeof TABS)[number]["id"];
/** The tabs the API filters by; "today" is a date range and "all" is none. */
export const API_TABS = ["needs-driver", "overdue", "upcoming", "live", "done", "cancelled"] as const;
export type ApiTab = (typeof API_TABS)[number];
export const DEFAULT_TAB: TabId = "upcoming";

export const SORTS = [
  { id: "pickup-asc", label: "Pickup: soonest first" },
  { id: "pickup-desc", label: "Pickup: latest first" },
  { id: "booked-desc", label: "Newest booked" },
  { id: "fare-desc", label: "Highest fare" },
] as const;
export type SortId = (typeof SORTS)[number]["id"];
/** What's ahead reads soonest first; what's behind (and the latest missed pickup), latest first. */
export const defaultSort = (tab: TabId): SortId => (tab === "overdue" || tab === "done" || tab === "cancelled" || tab === "all" ? "pickup-desc" : "pickup-asc");
/** Tabs that hold rides someone should act on: their count stands out. */
export const ACTION_TABS: readonly TabId[] = ["needs-driver", "overdue"];

export const DATES = [
  { id: "", label: "Any date" },
  { id: "tomorrow", label: "Tomorrow" },
  { id: "week", label: "Next 7 days" },
  { id: "month", label: "This month" },
  { id: "last-month", label: "Last month" },
  { id: "custom", label: "Custom dates" },
] as const;
export type DateId = (typeof DATES)[number]["id"];

export const TRIP_TYPES = [
  { value: "ONE_WAY", label: "One way" },
  { value: "ROUND_TRIP", label: "Round trip" },
  { value: "HOURLY", label: "By the hour" },
] as const;
export const TIMINGS = [
  { value: "SCHEDULED", label: "Scheduled" },
  { value: "IMMEDIATE", label: "Ride now" },
] as const;
export const PAYMENTS = [
  { value: "paid", label: "Paid" },
  { value: "unpaid", label: "Not paid yet" },
  { value: "balance-due", label: "Balance due" },
  { value: "refunded", label: "Refunded" },
  { value: "disputed", label: "Disputed" },
] as const;
export const AIRPORT_CODES = AIRPORTS.map((a) => ({ value: a.code, label: `${a.code} · ${a.city}` }));
export const STATUSES = (Object.keys(BOOKING_STATUS) as BookingStatus[]).map((s) => ({ value: s, label: BOOKING_STATUS[s] }));

/** Everything the page can be filtered by. Blank means "any". Dates are YYYY-MM-DD. */
export type BookingQuery = {
  tab: TabId; sort: SortId | ""; q: string;
  date: DateId; dateFrom: string; dateTo: string;
  categoryId: string; tripType: string; timing: string; payment: string; airport: string;
  providerId: string; driverId: string; status: string; urgent: boolean;
};
/** The filters a chip can clear, one at a time. */
export const FILTER_KEYS = ["categoryId", "tripType", "timing", "payment", "airport", "providerId", "driverId", "status"] as const;
export type FilterKey = (typeof FILTER_KEYS)[number];

export const EMPTY_QUERY: BookingQuery = {
  tab: DEFAULT_TAB, sort: "", q: "", date: "", dateFrom: "", dateTo: "",
  categoryId: "", tripType: "", timing: "", payment: "", airport: "", providerId: "", driverId: "", status: "", urgent: false,
};

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const oneOf = <T extends string>(list: readonly { id: T }[] | readonly { value: T }[], v: string | null): T | "" =>
  v && (list as readonly ({ id?: string; value?: string })[]).some((o) => (o.id ?? o.value) === v) ? (v as T) : "";

/** The page's link (?tab=…&payment=…) as a query; anything unknown is dropped. */
export function fromParams(p: URLSearchParams): BookingQuery {
  const tab = oneOf(TABS, p.get("tab")) || (p.get("urgent") === "1" ? "needs-driver" : DEFAULT_TAB);
  const date = oneOf(DATES, p.get("date"));
  const text = (k: string, max = 64) => (p.get(k) ?? "").trim().slice(0, max);
  return {
    tab, date, sort: oneOf(SORTS, p.get("sort")), q: text("q", 80),
    dateFrom: DAY.test(text("from")) ? text("from") : "", dateTo: DAY.test(text("to")) ? text("to") : "",
    categoryId: text("categoryId"), tripType: oneOf(TRIP_TYPES, p.get("tripType")), timing: oneOf(TIMINGS, p.get("timing")),
    payment: oneOf(PAYMENTS, p.get("payment")), airport: oneOf(AIRPORT_CODES, p.get("airport")),
    providerId: text("providerId"), driverId: text("driverId"), status: oneOf(STATUSES, p.get("status")), urgent: p.get("urgent") === "1",
  };
}

/** The query as the page's link, leaving out what's at its default. `view` keeps the dashboard on Bookings. */
export function toParams(q: BookingQuery): URLSearchParams {
  const p = new URLSearchParams({ view: "queue" });
  if (q.tab !== DEFAULT_TAB) p.set("tab", q.tab);
  if (q.sort && q.sort !== defaultSort(q.tab)) p.set("sort", q.sort);
  if (q.q.trim()) p.set("q", q.q.trim());
  if (q.date && q.tab !== "today") {
    p.set("date", q.date);
    if (q.date === "custom") { if (q.dateFrom) p.set("from", q.dateFrom); if (q.dateTo) p.set("to", q.dateTo); }
  }
  for (const k of FILTER_KEYS) if (q[k]) p.set(k, q[k]);
  if (q.urgent) p.set("urgent", "1");
  return p;
}

/** Local midnight `days` after `d`'s day. */
const midnight = (d: Date, days = 0) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + days);
const atDay = (day: string, days = 0) => {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(y, m - 1, d + days);
};

/** Today in the viewer's own time zone, as the API's from/to. */
export const todayRange = (now = new Date()) => ({ from: midnight(now).toISOString(), to: midnight(now, 1).toISOString() });

/** The pickup window for a date choice, in the viewer's own time zone; null for any date. */
export function dateRange(q: Pick<BookingQuery, "date" | "dateFrom" | "dateTo">, now = new Date()): { from?: string; to?: string } | null {
  switch (q.date) {
    case "tomorrow": return { from: midnight(now, 1).toISOString(), to: midnight(now, 2).toISOString() };
    case "week": return { from: midnight(now).toISOString(), to: midnight(now, 7).toISOString() };
    case "month": return { from: new Date(now.getFullYear(), now.getMonth(), 1).toISOString(), to: new Date(now.getFullYear(), now.getMonth() + 1, 1).toISOString() };
    case "last-month": return { from: new Date(now.getFullYear(), now.getMonth() - 1, 1).toISOString(), to: new Date(now.getFullYear(), now.getMonth(), 1).toISOString() };
    case "custom": {
      if (!q.dateFrom && !q.dateTo) return null;
      return { ...(q.dateFrom ? { from: atDay(q.dateFrom).toISOString() } : {}), ...(q.dateTo ? { to: atDay(q.dateTo, 1).toISOString() } : {}) };
    }
    default: return null;
  }
}

/** The API's filters for a query, without the tab: shared by the list, the counts and the export. */
function apiFilters(q: BookingQuery, now: Date): Record<string, string> {
  const out: Record<string, string> = {};
  if (q.q.trim()) out.q = q.q.trim();
  const range = q.tab === "today" ? todayRange(now) : dateRange(q, now);
  if (range?.from) out.from = range.from;
  if (range?.to) out.to = range.to;
  for (const k of FILTER_KEYS) if (q[k]) out[k] = q[k];
  if (q.urgent) out.urgent = "1";
  return out;
}

/** The API's query for the list (and the export): filters, the tab and the sort. */
export function listQuery(q: BookingQuery, now = new Date()): Record<string, string> {
  const out = apiFilters(q, now);
  if ((API_TABS as readonly string[]).includes(q.tab)) out.tab = q.tab;
  out.sort = q.sort || defaultSort(q.tab);
  return out;
}

/** The API's query for the tab counts: the same filters, with today's bounds and no tab. */
export function countsQuery(q: BookingQuery, now = new Date()): Record<string, string> {
  const out = apiFilters({ ...q, tab: "all" }, now);
  const today = todayRange(now);
  return { ...out, dayFrom: today.from, dayTo: today.to };
}

export type BookingCounts = { all: number; today: number | null } & Record<ApiTab, number>;

/** How many filters are set beyond the tab and the search (for the Filters button). */
export const filterCount = (q: BookingQuery) => FILTER_KEYS.filter((k) => q[k]).length + (q.date && q.tab !== "today" ? 1 : 0) + (q.urgent ? 1 : 0);

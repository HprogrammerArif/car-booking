import { money } from "@/lib/format";
import type { DashboardChart, DashboardStat } from "./types";

export const REVENUE_RANGES = [
  { id: "week", label: "Week", caption: "Last 7 days" },
  { id: "month", label: "Month", caption: "Last 30 days" },
  { id: "year", label: "Year", caption: "Last 12 months" },
  { id: "all", label: "All", caption: "All time, by year" },
] as const;
export type RevenueRange = (typeof REVENUE_RANGES)[number]["id"];

/** GET /admin/revenue: completed fares per day, month or year, oldest first. `start` is YYYY-MM-DD in the viewer's zone. */
export type Revenue = {
  range: RevenueRange;
  unit: "day" | "month" | "year";
  totalCents: number;
  rides: number;
  buckets: { start: string; cents: number; rides: number }[];
};

/** `start` is a calendar date, so format it in UTC to keep the same day. */
const fmt = (start: string, o: Intl.DateTimeFormatOptions) => new Date(`${start}T12:00:00Z`).toLocaleDateString("en-US", { ...o, timeZone: "UTC" });

/** The overview chart for one range. With 30 bars only every fifth day is labelled under the axis. */
export function revenueChart(r: Revenue, source: NonNullable<DashboardChart["source"]> = "admin"): DashboardChart {
  const n = r.buckets.length;
  return {
    title: source === "driver" ? "Your earnings (pay and tips)" : "Completed fares",
    source,
    caption: REVENUE_RANGES.find((x) => x.id === r.range)!.caption,
    prefix: "$",
    range: r.range,
    bars: r.buckets.map((b, i) => {
      const value = b.cents / 100;
      const rides = `${b.rides} ${b.rides === 1 ? "ride" : "rides"}`;
      if (r.unit === "year") return { label: fmt(b.start, { year: "numeric" }), value, note: rides };
      if (r.unit === "month") return { label: fmt(b.start, { month: "short", year: "numeric" }), tick: fmt(b.start, { month: "short" }), value, note: rides };
      return {
        label: fmt(b.start, { weekday: "short", month: "short", day: "numeric" }),
        tick: n <= 7 ? fmt(b.start, { weekday: "short" }) : (n - 1 - i) % 5 === 0 ? fmt(b.start, { day: "numeric" }) : "",
        value,
        note: rides,
      };
    }),
  };
}

/** The overview's "completed fares" figure for the chosen range. */
export function revenueStat(r: Revenue, source: NonNullable<DashboardChart["source"]> = "admin"): DashboardStat {
  const caption = REVENUE_RANGES.find((x) => x.id === r.range)!.caption.replace(", by year", "").toLowerCase();
  return { id: "fares", k: money(r.totalCents), v: `${source === "driver" ? "earned" : "completed fares"}, ${caption} (${r.rides} ${r.rides === 1 ? "ride" : "rides"})` };
}

import { redirect } from "next/navigation";
import { NextResponse, type NextRequest } from "next/server";
import { api, ApiError, errorMessage } from "@/lib/api/server";
import type { BookingStatus } from "@/lib/api/types";
import { getSessionUser } from "@/lib/auth/session";
import { BRAND } from "@/lib/config";
import { adminExportSchema } from "@/lib/dashboards/admin-bookings-schema";
import { BOOKING_STATUS } from "@/lib/format";
import { pickupZone, zoneName } from "@/lib/pickup-time";
import { viewerTimeZone } from "@/lib/time-zone";

type ExportRow = {
  reference: string; status: BookingStatus; timing: "SCHEDULED" | "IMMEDIATE"; tripType: "ONE_WAY" | "ROUND_TRIP" | "HOURLY"; hours: number | null;
  scheduledAt: string; createdAt: string; pickupAddress: string; pickupLat: number; pickupLng: number; dropoffAddress: string;
  passengers: number; luggage: number; distanceMiles: number; quotedFareCents: number; finalFareCents: number | null;
  flightNumber: string | null; cancelReason: string | null; payment: string;
  category: { name: string }; customer: { name: string; email: string; phone: string | null } | null;
  driver: { user: { name: string } } | null; provider: { displayName: string } | null; vehicle: { licensePlate: string } | null;
};
type Export = { rows: ExportRow[]; truncated: boolean; limit: number };

const TRIP = { ONE_WAY: "One way", ROUND_TRIP: "Round trip", HOURLY: "By the hour" } as const;

/** The admin's Bookings list as a spreadsheet: every ride the current tab, filters and sort show. */
export async function GET(req: NextRequest) {
  const user = await getSessionUser();
  // A relative redirect: behind the proxy the request URL is the container's own address.
  if (!user || user.role !== "admin") redirect(`/login?next=${encodeURIComponent("/dashboard/admin?view=queue")}`);
  const parsed = adminExportSchema.safeParse(Object.fromEntries(req.nextUrl.searchParams));
  if (!parsed.success) return new NextResponse("Those filters couldn't be used. Go back and try again.", { status: 400 });
  let data: Export;
  try {
    data = await api<Export>("/admin/bookings/export", { query: parsed.data });
  } catch (error) {
    if (error instanceof ApiError && error.status < 500) return new NextResponse(errorMessage(error), { status: error.status });
    throw error;
  }
  const tz = await viewerTimeZone();
  const day = new Date().toLocaleDateString("en-CA", { timeZone: tz });
  return new NextResponse(toCsv(data, tz), {
    headers: {
      "cache-control": "private, no-store",
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="${BRAND.name}-bookings-${day}.csv"`,
    },
  });
}

const dollars = (cents: number | null) => (cents === null ? "" : (cents / 100).toFixed(2));
/** "2026-12-21 23:00 PST": sorts as text and reads in a spreadsheet. */
function stamp(iso: string, zone: string) {
  const d = new Date(iso);
  const date = d.toLocaleDateString("en-CA", { timeZone: zone });
  const time = d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: zone });
  return `${date} ${time} ${zoneName(zone, d)}`;
}

/** A CSV cell: quoted, and a leading = + - @ neutralised so spreadsheets don't run it as a formula. */
const cell = (v: string | number) => {
  const s = String(v);
  return `"${(/^[=+\-@\t\r]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;
};

function toCsv({ rows, truncated, limit }: Export, tz: string) {
  const head = [
    "Reference", "Status", "Pickup time (local)", "Booked at", "Trip", "Booked as", "Hours", "Vehicle class", "Pickup", "Drop-off",
    "Passengers", "Bags", "Miles", "Rider", "Rider email", "Rider phone", "Driver", "Fleet", "Plate", "Flight", "Fare", "Final fare", "Payment", "Cancel reason",
  ];
  const lines = rows.map((r) => [
    r.reference, BOOKING_STATUS[r.status] ?? r.status, stamp(r.scheduledAt, pickupZone(r.pickupLat, r.pickupLng)), stamp(r.createdAt, tz),
    TRIP[r.tripType], r.timing === "IMMEDIATE" ? "Ride now" : "Scheduled", r.hours ?? "", r.category.name, r.pickupAddress,
    r.tripType === "HOURLY" && !r.dropoffAddress ? "As directed by the client" : r.dropoffAddress,
    r.passengers, r.luggage, r.distanceMiles.toFixed(1), r.customer?.name ?? "", r.customer?.email ?? "", r.customer?.phone ?? "",
    r.driver?.user.name ?? "", r.provider?.displayName ?? "", r.vehicle?.licensePlate ?? "", r.flightNumber ?? "",
    dollars(r.quotedFareCents), dollars(r.finalFareCents), r.payment, r.cancelReason ?? "",
  ]);
  const note = truncated ? [[`Only the first ${limit.toLocaleString("en-US")} rides. Narrow the filters to export the rest.`]] : [];
  // A byte order mark so Excel reads the file as UTF-8.
  return "\uFEFF" + [head, ...lines, ...note].map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";
}

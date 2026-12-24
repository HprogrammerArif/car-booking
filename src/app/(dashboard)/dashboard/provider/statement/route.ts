import { redirect } from "next/navigation";
import { NextResponse, type NextRequest } from "next/server";
import { PDFDocument, rgb, StandardFonts, type PDFFont, type PDFPage } from "pdf-lib";
import { z } from "zod";
import { api, ApiError, errorMessage } from "@/lib/api/server";
import type { FleetStatement } from "@/lib/api/types";
import { getSessionUser } from "@/lib/auth/session";
import { BRAND } from "@/lib/config";
import { money } from "@/lib/format";
import { viewerTimeZone } from "@/lib/time-zone";

const querySchema = z.object({
  month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
  format: z.enum(["csv", "pdf"]),
});

/** A fleet's statement for one month: every completed ride with the fare split, as CSV or PDF. */
export async function GET(req: NextRequest) {
  const user = await getSessionUser();
  // A relative redirect: behind the proxy the request URL is the container's own address.
  if (!user || user.role !== "provider") redirect(`/login?next=${encodeURIComponent("/dashboard/provider?view=payouts")}`);
  const parsed = querySchema.safeParse(Object.fromEntries(req.nextUrl.searchParams));
  if (!parsed.success) return new NextResponse("Choose a month and a format (csv or pdf).", { status: 400 });
  const { month, format } = parsed.data;
  let s: FleetStatement;
  try {
    s = await api<FleetStatement>("/providers/me/statement", { query: { month, tz: await viewerTimeZone() } });
  } catch (error) {
    if (error instanceof ApiError && error.status < 500) return new NextResponse(errorMessage(error), { status: error.status });
    throw error;
  }
  const name = `${BRAND.name}-statement-${month}`;
  const headers = { "cache-control": "private, no-store" };
  if (format === "csv") {
    return new NextResponse(toCsv(s), {
      headers: { ...headers, "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="${name}.csv"` },
    });
  }
  return new NextResponse(Buffer.from(await toPdf(s)), {
    headers: { ...headers, "content-type": "application/pdf", "content-disposition": `attachment; filename="${name}.pdf"` },
  });
}

const dollars = (cents: number) => (cents / 100).toFixed(2);
const dayIn = (iso: string, tz: string) => new Date(iso).toLocaleDateString("en-CA", { timeZone: tz });
const monthLabel = (month: string) => new Date(`${month}-15T00:00:00Z`).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });

/** A CSV cell: quoted, and a leading = + - @ neutralised so spreadsheets don't run it as a formula. */
const cell = (v: string | number) => {
  const s = String(v);
  return `"${(/^[=+\-@\t\r]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;
};

function toCsv(s: FleetStatement) {
  const head = ["Reference", "Completed", "Route", "Driver", "Plate", "Paid online", "Fare", "Rider paid", "Rezerve commission", "Fleet share", "Driver pay", "Tip", "Sent to fleet"];
  const rows = s.rides.map((r) => [
    r.reference, dayIn(r.completedAt, s.tz), r.route, r.driver ?? "", r.licensePlate ?? "", r.paidOnline ? "Yes" : "No (paid to the driver)",
    dollars(r.fareCents), dollars(r.riderPaidCents), dollars(r.commissionCents), dollars(r.fleetShareCents), dollars(r.driverPayCents), dollars(r.tipCents), dollars(r.sentToFleetCents),
  ]);
  const t = s.totals;
  const total = ["Total", `${t.rides} ${t.rides === 1 ? "ride" : "rides"}`, "", "", "", "", dollars(t.fareCents), dollars(t.riderPaidCents), dollars(t.commissionCents), dollars(t.fleetShareCents), dollars(t.driverPayCents), dollars(t.tipCents), dollars(t.sentToFleetCents)];
  // A byte order mark so Excel reads the file as UTF-8.
  return "\uFEFF" + [head, ...rows, total].map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";
}

const INK = rgb(0.09, 0.09, 0.11);
const MUTED = rgb(0.42, 0.43, 0.47);
const RULE = rgb(0.86, 0.86, 0.88);
/** US Letter, landscape: room for the money columns. */
const PAGE = { width: 792, height: 612, margin: 40 };
const COLS: { label: string; width: number; right?: boolean }[] = [
  { label: "Ride", width: 70 }, { label: "Date", width: 62 }, { label: "Route", width: 190 }, { label: "Driver", width: 88 },
  { label: "Fare", width: 58, right: true }, { label: "Commission", width: 64, right: true }, { label: "Your share", width: 62, right: true },
  { label: "Driver pay", width: 58, right: true }, { label: "Tip", width: 48, right: true }, { label: "Sent", width: 0, right: true },
];
// The last column takes what is left.
COLS[COLS.length - 1].width = PAGE.width - PAGE.margin * 2 - COLS.slice(0, -1).reduce((n, c) => n + c.width, 0);

async function toPdf(s: FleetStatement) {
  const doc = await PDFDocument.create();
  doc.setTitle(`${BRAND.name} statement ${monthLabel(s.month)}`);
  doc.setAuthor(BRAND.name);
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const chars = new Set(regular.getCharacterSet());
  const safe = (t: string) => [...t.replace(/[\u2212\u2013\u2014]/g, "-")].map((c) => (chars.has(c.codePointAt(0)!) ? c : "?")).join("");
  /** Cuts text to fit a column, with an ellipsis. */
  const fit = (t: string, font: PDFFont, size: number, width: number) => {
    let out = safe(t);
    if (font.widthOfTextAtSize(out, size) <= width) return out;
    while (out.length > 1 && font.widthOfTextAtSize(`${out}...`, size) > width) out = out.slice(0, -1);
    return `${out}...`;
  };

  let page: PDFPage = doc.addPage([PAGE.width, PAGE.height]);
  let y = PAGE.height - PAGE.margin;
  const text = (t: string, x: number, size = 9, font = regular, color = INK) => page.drawText(safe(t), { x, y, size, font, color });
  const rule = () => page.drawLine({ start: { x: PAGE.margin, y }, end: { x: PAGE.width - PAGE.margin, y }, thickness: 0.75, color: RULE });
  const row = (cells: string[], font = regular) => {
    let x = PAGE.margin;
    COLS.forEach((c, i) => {
      const v = fit(cells[i] ?? "", font, 8.5, c.width - 6);
      page.drawText(v, { x: c.right ? x + c.width - 6 - font.widthOfTextAtSize(v, 8.5) : x, y, size: 8.5, font, color: INK });
      x += c.width;
    });
  };
  const header = () => {
    row(COLS.map((c) => c.label), bold);
    y -= 7;
    rule();
    y -= 13;
  };

  text(BRAND.name, PAGE.margin, 20, bold);
  y -= 24;
  text(`Statement for ${monthLabel(s.month)}`, PAGE.margin, 12, bold);
  y -= 15;
  text(`${s.fleet} · completed rides, times in ${s.tz}`, PAGE.margin, 9, regular, MUTED);
  y -= 28;

  const t = s.totals;
  const summary: [string, string][] = [
    ["Rides", String(t.rides)], ["Fares", money(t.fareCents)], ["Rezerve commission", money(t.commissionCents)],
    ["Your share", money(t.fleetShareCents)], ["Driver pay", money(t.driverPayCents)], ["Tips (to drivers)", money(t.tipCents)], ["Sent to you", money(t.sentToFleetCents)],
  ];
  const step = (PAGE.width - PAGE.margin * 2) / summary.length;
  summary.forEach(([k, v], i) => {
    page.drawText(safe(k), { x: PAGE.margin + i * step, y, size: 8, font: regular, color: MUTED });
    page.drawText(safe(v), { x: PAGE.margin + i * step, y: y - 14, size: 11, font: bold, color: INK });
  });
  y -= 44;

  if (!s.rides.length) {
    text("No completed rides this month.", PAGE.margin, 10, regular, MUTED);
  } else {
    header();
    for (const r of s.rides) {
      if (y < PAGE.margin + 20) {
        page = doc.addPage([PAGE.width, PAGE.height]);
        y = PAGE.height - PAGE.margin;
        header();
      }
      row([
        r.reference, dayIn(r.completedAt, s.tz), r.route, r.driver ?? "", money(r.fareCents), money(r.commissionCents),
        money(r.fleetShareCents), money(r.driverPayCents), money(r.tipCents), money(r.sentToFleetCents),
      ]);
      y -= 15;
    }
    y += 4;
    rule();
    y -= 13;
    row(["Total", "", `${t.rides} ${t.rides === 1 ? "ride" : "rides"}`, "", money(t.fareCents), money(t.commissionCents), money(t.fleetShareCents), money(t.driverPayCents), money(t.tipCents), money(t.sentToFleetCents)], bold);
  }
  y = PAGE.margin - 14;
  text("Rides paid to the driver directly (not online) show the full fare as your share; nothing passed through Rezerve.", PAGE.margin, 7.5, regular, MUTED);
  return doc.save();
}

import { redirect } from "next/navigation";
import { NextResponse, type NextRequest } from "next/server";
import { PDFDocument, rgb, StandardFonts, type PDFFont, type PDFPage } from "pdf-lib";
import { api, ApiError } from "@/lib/api/server";
import type { Booking } from "@/lib/api/types";
import { getSessionUser } from "@/lib/auth/session";
import { BRAND } from "@/lib/config";
import { duration, miles, money } from "@/lib/format";
import { paymentTotals } from "@/lib/payments";
import { pickupWhen } from "@/lib/pickup-time";

const FINISHED: Booking["status"][] = ["COMPLETED", "PAYMENT_PENDING", "PAID"];
const INK = rgb(0.09, 0.09, 0.11);
const MUTED = rgb(0.42, 0.43, 0.47);
const RULE = rgb(0.86, 0.86, 0.88);
const PAGE = { width: 612, height: 792, margin: 56 };

/** A rider's receipt for a finished ride, as a PDF download. */
export async function GET(_: NextRequest, ctx: RouteContext<"/rides/[id]/receipt">) {
  const { id } = await ctx.params;
  const user = await getSessionUser();
  // A relative redirect: behind the proxy the request URL is the container's own address.
  if (!user || user.role !== "customer") redirect(`/login?next=${encodeURIComponent(`/rides/${id}`)}`);
  let booking: Booking;
  try {
    booking = await api<Booking>(`/bookings/${encodeURIComponent(id)}`);
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 400)) return new NextResponse("Ride not found", { status: 404 });
    throw error;
  }
  if (!FINISHED.includes(booking.status)) return new NextResponse("The receipt is ready once the ride ends.", { status: 409 });

  const pdf = await receiptPdf(booking);
  return new NextResponse(Buffer.from(pdf), {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": `attachment; filename="${BRAND.name}-receipt-${booking.reference}.pdf"`,
      "cache-control": "private, no-store",
    },
  });
}

async function receiptPdf(b: Booking) {
  const doc = await PDFDocument.create();
  doc.setTitle(`${BRAND.name} receipt ${b.reference}`);
  doc.setAuthor(BRAND.name);
  const page = doc.addPage([PAGE.width, PAGE.height]);
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const w = new Writer(page, regular, bold);

  const fare = b.finalFareCents ?? b.quotedFareCents;
  const totals = paymentTotals(b);
  const online = b.paymentMode !== null;

  // Header: brand on the left, receipt number on the right.
  w.text(BRAND.name, { x: PAGE.margin, size: 22, font: bold });
  w.right(`Receipt ${b.reference}`, { size: 11, font: bold });
  w.down(16);
  w.text(BRAND.tagline, { x: PAGE.margin, size: 9, color: MUTED });
  w.right(`Issued ${new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}`, { size: 9, color: MUTED });
  w.down(22);
  w.rule();

  w.down(30);
  w.text(money(online ? totals.net + totals.tip : fare), { x: PAGE.margin, size: 28, font: bold });
  w.down(16);
  w.text(online ? "Total charged to your card" : "Fare, settled with your driver", { x: PAGE.margin, size: 10, color: MUTED });
  w.down(30);

  w.heading("Trip");
  w.pair("Pickup", b.pickupAddress);
  if (b.tripType !== "HOURLY") w.pair("Destination", b.dropoffAddress);
  w.pair("Pickup time", pickupWhen(b.scheduledAt, b.pickupLat, b.pickupLng));
  if (b.completedAt) w.pair("Completed", pickupWhen(b.completedAt, b.pickupLat, b.pickupLng));
  w.pair("Vehicle class", `${b.category.name}${b.tripType === "ROUND_TRIP" ? ", round trip" : ""}`);
  w.pair(b.tripType === "HOURLY" ? "Booked for" : "Distance",
    b.tripType === "HOURLY" && b.hours ? `${b.hours} ${b.hours === 1 ? "hour" : "hours"}` : `${miles(b.distanceKm)}, about ${duration(b.durationMinutes)}`);
  w.pair("Passengers", String(b.passengers));
  if (b.passengerName) w.pair("Rider", b.passengerName);
  if (b.driver) w.pair("Driver", b.driver.user.name);
  if (b.vehicle) w.pair("Vehicle", `${b.vehicle.color} ${b.vehicle.make} ${b.vehicle.model}, ${b.vehicle.licensePlate}`);
  if (b.provider) w.pair("Operated by", b.provider.displayName);
  w.down(14);

  w.heading("Payment");
  if (b.finalFareCents !== null && b.finalFareCents !== b.quotedFareCents) w.amount("Upfront price", money(b.quotedFareCents));
  w.amount("Ride fare", money(fare));
  if (online) {
    if (totals.advance > 0) w.amount(b.paymentMode === "DEPOSIT" ? `Deposit paid (${b.depositPercent}%)` : "Paid when booking", money(totals.advance));
    if (totals.balance > 0) w.amount("Balance paid after the ride", money(totals.balance));
    if (totals.refunded > 0) w.amount("Refunded to your card", `-${money(totals.refunded)}`);
    if (totals.tip > 0) w.amount("Tip for your driver", money(totals.tip));
    if (totals.due > 0) w.amount("Still to pay", money(totals.due));
  }
  w.down(6);
  w.rule();
  w.down(20);
  w.amount(online ? "Total charged" : "Total fare", money(online ? totals.net + totals.tip : fare), true);
  w.down(8);
  w.text(online ? "Paid by card through Rezerve." : "This fare was paid to your driver. Nothing was charged through Rezerve.", { x: PAGE.margin, size: 9, color: MUTED });

  // Footer.
  w.text(`Questions about this ride? ${BRAND.supportEmail} or ${BRAND.supportPhone}. Quote ${b.reference}.`, { x: PAGE.margin, y: PAGE.margin, size: 8, color: MUTED });
  return doc.save();
}

type TextOpts = { x?: number; y?: number; size?: number; font?: PDFFont; color?: ReturnType<typeof rgb> };

/** Writes down the page from the top, keeping track of where the next line goes. */
class Writer {
  y = PAGE.height - PAGE.margin;
  private readonly chars: Set<number>;
  constructor(private page: PDFPage, private regular: PDFFont, private bold: PDFFont) {
    this.chars = new Set(regular.getCharacterSet());
  }
  /** The standard fonts only cover Western characters; anything else prints as "?". */
  private safe(s: string) {
    return [...s.replace(/[\u2212\u2013\u2014]/g, "-")].map((c) => (this.chars.has(c.codePointAt(0)!) ? c : "?")).join("");
  }
  down(by: number) {
    this.y -= by;
  }
  text(s: string, { x = PAGE.margin, y = this.y, size = 10, font = this.regular, color = INK }: TextOpts = {}) {
    this.page.drawText(this.safe(s), { x, y, size, font, color });
  }
  right(s: string, opts: TextOpts = {}) {
    const font = opts.font ?? this.regular, size = opts.size ?? 10;
    this.text(s, { ...opts, x: PAGE.width - PAGE.margin - font.widthOfTextAtSize(this.safe(s), size) });
  }
  rule() {
    this.page.drawLine({ start: { x: PAGE.margin, y: this.y }, end: { x: PAGE.width - PAGE.margin, y: this.y }, thickness: 0.75, color: RULE });
  }
  heading(s: string) {
    this.text(s, { size: 12, font: this.bold });
    this.down(8);
    this.rule();
    this.down(18);
  }
  /** A label with a value beside it; long values wrap. */
  pair(label: string, value: string) {
    this.text(label, { size: 9.5, color: MUTED });
    const lines = this.wrap(this.safe(value), 9.5, PAGE.width - PAGE.margin * 2 - 120);
    lines.forEach((line, i) => {
      this.text(line, { x: PAGE.margin + 120, size: 9.5 });
      if (i < lines.length - 1) this.down(13);
    });
    this.down(18);
  }
  amount(label: string, value: string, strong = false) {
    const size = strong ? 12 : 10, font = strong ? this.bold : this.regular;
    this.text(label, { size, font });
    this.right(value, { size, font });
    this.down(strong ? 20 : 17);
  }
  private wrap(s: string, size: number, width: number) {
    const lines: string[] = [];
    let line = "";
    for (const word of s.split(/\s+/)) {
      const next = line ? `${line} ${word}` : word;
      if (line && this.regular.widthOfTextAtSize(next, size) > width) {
        lines.push(line);
        line = word;
      } else line = next;
    }
    return line ? [...lines, line] : lines;
  }
}

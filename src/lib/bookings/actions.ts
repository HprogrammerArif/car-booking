"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { api, errorMessage } from "@/lib/api/server";
import type { Booking, PaymentStart } from "@/lib/api/types";
import { getSessionUser } from "@/lib/auth/session";
import { apiUrl } from "@/lib/api/tokens";
import { SITE_URL } from "@/lib/site-url";
import { pickupZone, zonedInstant } from "@/lib/pickup-time";
import { apiSeats, MAX_CHILD_SEATS, seatTotal, tidyFlight } from "@/lib/ride-extras";

export type ActionResult = { ok: true } | { ok: false; error: string };

/** A booking that waits for payment comes back with what the browser needs to take the card. */
export type BookResult = { ok: true; bookingId: string; payment: PaymentStart; returnRide: CreatedReturn | null } | { ok: false; error: string };

/** The ride back booked with a ride: charged on the same card once the first payment goes through. */
type CreatedReturn = { id: string; reference: string; status: Booking["status"]; quotedFareCents: number; amountDueNowCents: number };

const flightField = z.string().trim().max(12).transform((v, ctx) => {
  const tidy = tidyFlight(v);
  if (!tidy) ctx.addIssue({ code: "custom", message: "Enter your flight number like AA 1234" });
  return tidy ?? v;
});

const bookSchema = z.object({
  quoteToken: z.string().min(10).max(4096),
  notes: z.string().trim().max(500).optional(),
  /** Booking for someone else: who rides, so the driver can reach them. */
  passenger: z.object({
    name: z.string().trim().min(2, "Add the passenger's name").max(120),
    phone: z.string().regex(/^\+[1-9]\d{6,14}$/, "Add the passenger's mobile number"),
  }).optional(),
  /** Airport pickups: the arrival flight, tidied to "AA 1234". */
  flightNumber: flightField.optional(),
  /** A ride back, booked with this one from its own quote. */
  returnTrip: z.object({ quoteToken: z.string().min(10).max(4096), flightNumber: flightField.optional() }).optional(),
});

/**
 * Books a ride from a signed quote. Without online payment it opens the ride's
 * page; with it, it hands back the payment for the card form.
 */
export async function createBooking(_: BookResult | undefined, formData: FormData): Promise<BookResult> {
  const user = await getSessionUser();
  if (!user || user.role !== "customer") return { ok: false, error: "Sign in with a rider account to book." };
  const forSomeone = formData.get("forSomeone") === "on";
  const parsed = bookSchema.safeParse({
    quoteToken: formData.get("quoteToken"),
    notes: formData.get("notes") || undefined,
    passenger: forSomeone ? { name: formData.get("passengerName") ?? "", phone: formData.get("passengerPhone") ?? "" } : undefined,
    flightNumber: String(formData.get("flightNumber") ?? "").trim() || undefined,
    returnTrip: formData.get("returnQuoteToken")
      ? { quoteToken: formData.get("returnQuoteToken"), flightNumber: String(formData.get("returnFlightNumber") ?? "").trim() || undefined }
      : undefined,
  });
  if (!parsed.success) {
    const passenger = parsed.error.issues.find((i) => i.path[0] === "passenger" || i.path[0] === "flightNumber" || i.path[1] === "flightNumber");
    return { ok: false, error: passenger?.message ?? "This price is no longer valid. Go back and choose your vehicle again." };
  }
  type Created = Booking & { payment: PaymentStart | null; returnRide: CreatedReturn | null; returnError: string | null };
  let booking: Created;
  try {
    booking = await api<Created>("/bookings", { method: "POST", body: parsed.data });
  } catch (error) {
    return { ok: false, error: errorMessage(error) };
  }
  if (booking.status === "PENDING" && booking.payment?.clientSecret)
    return { ok: true, bookingId: booking.id, payment: booking.payment, returnRide: booking.returnRide };
  // The ride is booked, but its ride back couldn't be: say why on the ride's page.
  redirect(`/rides/${booking.id}?booked=1${booking.returnError ? `&backError=${encodeURIComponent(booking.returnError.slice(0, 200))}` : ""}`);
}

const idSchema = z.string().min(1).max(64);
type Started = { ok: true; payment: PaymentStart } | { ok: false; error: string };

async function start(path: string): Promise<Started> {
  try {
    return { ok: true, payment: await api<PaymentStart>(path, { method: "POST", body: {} }) };
  } catch (error) {
    return { ok: false, error: errorMessage(error) };
  }
}

/** Picks up paying for a booking that is waiting for payment. */
export async function startPayment(id: string): Promise<Started> {
  if (!idSchema.safeParse(id).success) return { ok: false, error: "Booking not found" };
  return start(`/bookings/${encodeURIComponent(id)}/payment`);
}

/** Pays the balance after the ride, when the saved card couldn't be charged. */
export async function startBalancePayment(id: string): Promise<Started> {
  if (!idSchema.safeParse(id).success) return { ok: false, error: "Booking not found" };
  return start(`/bookings/${encodeURIComponent(id)}/payment/balance`);
}

/** After Stripe.js finishes: the API checks with Stripe and moves the booking on. */
export async function syncPayment(id: string): Promise<{ ok: true; status: Booking["status"] } | { ok: false; error: string }> {
  if (!idSchema.safeParse(id).success) return { ok: false, error: "Booking not found" };
  try {
    const booking = await api<Booking>(`/bookings/${encodeURIComponent(id)}/payment/sync`, { method: "POST", body: {} });
    revalidatePath(`/rides/${id}`);
    return { ok: true, status: booking.status };
  } catch (error) {
    return { ok: false, error: errorMessage(error) };
  }
}

const tipSchema = z.object({ id: idSchema, amountCents: z.number().int().min(100, "The smallest tip is $1").max(50_000, "The largest tip is $500") });

/** A tip for the driver: charged straight away on a saved card, otherwise paid in the card form. */
export async function tipDriver(id: string, amountCents: number): Promise<{ ok: true; paid: boolean; payment?: PaymentStart } | { ok: false; error: string }> {
  const parsed = tipSchema.safeParse({ id, amountCents });
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  try {
    const res = await api<{ paid: true; amountCents: number } | ({ paid: false } & PaymentStart)>(`/bookings/${encodeURIComponent(id)}/tip`, { method: "POST", body: { amountCents } });
    if (res.paid) {
      revalidatePath(`/rides/${id}`);
      return { ok: true, paid: true };
    }
    return { ok: true, paid: false, payment: { clientSecret: res.clientSecret, amountCents: res.amountCents } };
  } catch (error) {
    return { ok: false, error: errorMessage(error) };
  }
}

const changeSchema = z.object({
  id: idSchema,
  /** New pickup date and time on the pickup's clock; left out for rides booked for now. */
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  time: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  notes: z.string().trim().max(500, "Keep the note under 500 characters"),
  passenger: z.object({
    name: z.string().trim().min(2, "Add the passenger's name").max(120),
    phone: z.string().regex(/^\+[1-9]\d{6,14}$/, "Add the passenger's mobile number"),
  }).nullable(),
  /** Left out when unchanged. */
  seats: z.object({
    infantSeats: z.number().int().min(0).max(MAX_CHILD_SEATS),
    toddlerSeats: z.number().int().min(0).max(MAX_CHILD_SEATS),
    boosterSeats: z.number().int().min(0).max(MAX_CHILD_SEATS),
  }).refine((s) => seatTotal(s) <= MAX_CHILD_SEATS, `Up to ${MAX_CHILD_SEATS} child seats per ride`).optional(),
});

export type ChangeInput = z.input<typeof changeSchema>;

/** Changes the time, pickup note or passenger of a ride no driver has taken yet. */
export async function changeBooking(input: ChangeInput): Promise<ActionResult> {
  const parsed = changeSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const { id, date, time, notes, passenger, seats } = parsed.data;
  try {
    const path = `/bookings/${encodeURIComponent(id)}`;
    const body: Record<string, unknown> = { notes: notes || null, passenger, ...(seats && { childSeats: apiSeats(seats) }) };
    if (date && time) {
      const booking = await api<Booking>(path);
      body.scheduledAt = zonedInstant(date, time, pickupZone(booking.pickupLat, booking.pickupLng)).toISOString();
    }
    await api(path, { method: "PATCH", body });
  } catch (error) {
    return { ok: false, error: errorMessage(error) };
  }
  revalidatePath(`/rides/${id}`);
  return { ok: true };
}

/** Adds, changes or removes (empty) a ride's arrival flight. Allowed until the ride starts. */
export async function setFlightNumber(id: string, raw: string): Promise<ActionResult> {
  if (!idSchema.safeParse(id).success) return { ok: false, error: "Booking not found" };
  const value = raw.trim();
  const flightNumber = value ? tidyFlight(value) : null;
  if (value && !flightNumber) return { ok: false, error: "Enter your flight number like AA 1234" };
  try {
    await api(`/bookings/${encodeURIComponent(id)}`, { method: "PATCH", body: { flightNumber } });
  } catch (error) {
    return { ok: false, error: errorMessage(error) };
  }
  revalidatePath(`/rides/${id}`);
  return { ok: true };
}

/**
 * A link anyone can open to follow the ride live (no contact details on it).
 * The same link each time; it stops working 12 hours after the ride ends.
 */
export async function shareTrip(id: string): Promise<{ ok: true; url: string } | { ok: false; error: string }> {
  if (!idSchema.safeParse(id).success) return { ok: false, error: "Booking not found" };
  try {
    const { token } = await api<{ token: string }>(`/bookings/${encodeURIComponent(id)}/share`, { method: "POST", body: {} });
    return { ok: true, url: `${SITE_URL}/trip/${token}` };
  } catch (error) {
    return { ok: false, error: errorMessage(error) };
  }
}

const rateSchema = z.object({
  id: idSchema,
  driverScore: z.number().int().min(1, "Choose the driver's stars").max(5),
  vehicleScore: z.number().int().min(1, "Choose the car's stars").max(5),
  comment: z.string().trim().max(1000, "Keep the comment under 1,000 characters"),
});

/** The rider's stars for the driver and the car after a ride. */
export async function rateRide(input: z.input<typeof rateSchema>): Promise<ActionResult> {
  const parsed = rateSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const { id, comment, ...scores } = parsed.data;
  try {
    await api(`/bookings/${encodeURIComponent(id)}/rating`, { method: "POST", body: comment ? { ...scores, comment } : scores });
  } catch (error) {
    return { ok: false, error: errorMessage(error) };
  }
  revalidatePath(`/rides/${id}`);
  return { ok: true };
}

const cancelSchema = z.object({ id: z.string().min(1).max(64), reason: z.string().trim().max(300).optional() });

export async function cancelBooking(id: string, reason?: string): Promise<ActionResult> {
  const parsed = cancelSchema.safeParse({ id, reason: reason || undefined });
  if (!parsed.success) return { ok: false, error: "Please check the reason." };
  try {
    await api(`/bookings/${encodeURIComponent(parsed.data.id)}/cancel`, {
      method: "POST",
      body: parsed.data.reason && parsed.data.reason.length >= 2 ? { reason: parsed.data.reason } : {},
    });
  } catch (error) {
    return { ok: false, error: errorMessage(error) };
  }
  revalidatePath(`/rides/${parsed.data.id}`);
  return { ok: true };
}

/**
 * Where the rider's page can open a WebSocket for live updates on their ride:
 * the API's `/live` socket with a two-minute ticket (browsers can't send our
 * bearer token on a socket). Null when signed out or not their ride.
 */
export async function liveRideUrl(bookingId: string): Promise<string | null> {
  if (!idSchema.safeParse(bookingId).success) return null;
  try {
    const { path, ticket } = await api<{ path: string; ticket: string }>(`/bookings/${encodeURIComponent(bookingId)}/live-ticket`, { method: "POST", body: {} });
    const url = new URL(path, apiUrl());
    url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
    url.searchParams.set("ticket", ticket);
    return url.toString();
  } catch {
    return null;
  }
}

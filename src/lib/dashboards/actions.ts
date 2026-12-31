"use server";

import { revalidatePath, updateTag } from "next/cache";
import { z } from "zod";
import { api, ApiError, errorMessage } from "@/lib/api/server";
import type { Category, Invitation } from "@/lib/api/types";
import { getSessionUser } from "@/lib/auth/session";
import type { Role } from "@/lib/auth/roles";
import { SITE_CONTENT_TAG } from "@/lib/site-content-tag";
import { isSavedAccent, type Accent } from "@/lib/accent";
import { CATALOG_TAG } from "@/lib/catalog-shared";
import { viewerTimeZone } from "@/lib/time-zone";
import { REVENUE_RANGES, revenueChart, revenueStat, type Revenue } from "./revenue";
import type { DashboardChart, DashboardStat, Op, PayoutRole } from "./types";

export type Result<T = undefined> = { ok: true; data?: T } | { ok: false; error: string; fields?: Record<string, string> };

const id = z.string().min(1).max(64);
const note = z.string().trim().min(2, "Give a short reason").max(500).optional();

const opSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("job.accept"), id, seatsConfirmed: z.boolean().optional() }),
  z.object({ kind: z.literal("job.status"), id, status: z.enum(["DRIVER_EN_ROUTE", "DRIVER_ARRIVED", "IN_PROGRESS", "COMPLETED"]) }),
  z.object({ kind: z.literal("job.release"), id }),
  z.object({ kind: z.literal("job.noShow"), id }),
  z.object({ kind: z.literal("vehicle.availability"), id, status: z.enum(["AVAILABLE", "TEMPORARILY_UNAVAILABLE", "MAINTENANCE"]) }),
  z.object({ kind: z.literal("invite.revoke"), id }),
  z.object({ kind: z.literal("assignment.end"), id }),
  z.object({ kind: z.literal("verify"), entity: z.enum(["drivers", "providers", "vehicles"]), id, decision: z.enum(["APPROVED", "REJECTED", "SUSPENDED"]) }),
  z.object({ kind: z.literal("user.status"), id, status: z.enum(["ACTIVE", "SUSPENDED"]) }),
  z.object({ kind: z.literal("vehicle.clearPhotos"), id }),
  z.object({ kind: z.literal("booking.cancel"), id }),
  z.object({ kind: z.literal("safety.status"), id, status: z.enum(["OPEN", "INVESTIGATING", "RESOLVED"]) }),
]);

/** Which role may run each kind of change. The API checks again; this just fails fast. */
const OWNER: Record<Op["kind"], Role> = {
  "job.accept": "driver",
  "job.status": "driver",
  "job.release": "driver",
  "job.noShow": "driver",
  "vehicle.availability": "provider",
  "invite.revoke": "provider",
  "assignment.end": "provider",
  verify: "admin",
  "user.status": "admin",
  "vehicle.clearPhotos": "admin",
  "booking.cancel": "admin",
  "safety.status": "admin",
};

const path = (s: string) => encodeURIComponent(s);

async function signedIn(role: Role) {
  const user = await getSessionUser();
  if (!user) return { ok: false as const, error: "Your session has ended. Please sign in again." };
  if (user.role !== role) return { ok: false as const, error: "Your account can't do that." };
  return null;
}

async function run(fn: () => Promise<unknown>, role: Role): Promise<Result> {
  try {
    await fn();
  } catch (error) {
    return { ok: false, error: errorMessage(error), fields: error instanceof ApiError ? error.fields : undefined };
  }
  revalidatePath(`/dashboard/${role}`);
  return { ok: true };
}

/**
 * The driver's phone, every few seconds on the way or on the ride: where it is,
 * for the rider's live map. `stop` once the ride no longer shares a location.
 * Nothing on the page changes, so nothing is revalidated.
 */
export async function reportLocation(id: string, spot: { lat: number; lng: number; heading: number | null; accuracy: number }): Promise<{ ok: boolean; stop?: boolean }> {
  const denied = await signedIn("driver");
  if (denied) return { ok: false, stop: true };
  const parsed = z.object({
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180),
    heading: z.number().min(0).max(360).nullable(),
    accuracy: z.number().min(0).max(100_000),
  }).safeParse(spot);
  if (!parsed.success || !/^[A-Za-z0-9_-]{1,64}$/.test(id)) return { ok: false };
  try {
    await api(`/jobs/${path(id)}/location`, { method: "POST", body: parsed.data });
    return { ok: true };
  } catch (error) {
    // Not on the way or on the ride any more (or not theirs): stop sending.
    return { ok: false, stop: error instanceof ApiError && (error.status === 409 || error.status === 404 || error.status === 403) };
  }
}

/** Runs a dashboard button. `input` is the note typed for a rejection or suspension. */
export async function runOp(raw: Op, input?: string): Promise<Result> {
  const parsed = opSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "That action isn't available." };
  const op = parsed.data;
  const role = OWNER[op.kind];
  const denied = await signedIn(role);
  if (denied) return denied;
  const reason = note.safeParse(input || undefined);
  if (!reason.success) return { ok: false, error: reason.error.issues[0].message };

  return run(() => {
    switch (op.kind) {
      case "job.accept":
        return api(`/jobs/${path(op.id)}/accept`, { method: "POST", body: op.seatsConfirmed ? { seatsConfirmed: true } : {} });
      case "job.status":
        return api(`/jobs/${path(op.id)}/status`, { method: "POST", body: { status: op.status } });
      case "job.release":
        return api(`/jobs/${path(op.id)}/release`, { method: "POST" });
      case "job.noShow":
        return api(`/jobs/${path(op.id)}/no-show`, { method: "POST" });
      case "vehicle.availability":
        return api(`/providers/me/vehicles/${path(op.id)}/availability`, { method: "POST", body: { status: op.status } });
      case "invite.revoke":
        return api(`/providers/me/invitations/${path(op.id)}/revoke`, { method: "POST" });
      case "assignment.end":
        return api(`/providers/me/assignments/${path(op.id)}/end`, { method: "POST" });
      case "verify":
        return api(`/admin/${op.entity}/${path(op.id)}/verification`, { method: "POST", body: { decision: op.decision, note: reason.data } });
      case "user.status":
        if (!reason.data) throw new ApiError(400, "Give a short reason");
        return api(`/admin/users/${path(op.id)}/status`, { method: "POST", body: { status: op.status, note: reason.data } });
      case "vehicle.clearPhotos":
        return api(`/admin/vehicles/${path(op.id)}/photos`, { method: "DELETE" });
      case "booking.cancel":
        return cancelAndRefund(op.id, reason.data);
      case "safety.status":
        if (op.status === "RESOLVED" && !reason.data) throw new ApiError(400, "Say what you found or did");
        return api(`/admin/safety-reports/${path(op.id)}`, { method: "PATCH", body: { status: op.status, ...(reason.data ? { note: reason.data } : {}) } });
    }
  }, role);
}

/** Admin: cancels a ride and refunds the rider in full. The reason goes in the rider's email. */
async function cancelAndRefund(bookingId: string, reason: string | undefined) {
  if (!reason || reason.length < 3) throw new ApiError(400, "Give a short reason for the rider");
  const res = await api<{ refund: { refundFailed: boolean } }>(`/admin/bookings/${path(bookingId)}/cancel`, {
    method: "POST", body: { reason },
  });
  if (res.refund.refundFailed) {
    throw new ApiError(502, "The ride is cancelled, but the refund didn't go through. Refund the rider from the Stripe dashboard.");
  }
}

// ── Forms ──

/** Invites a driver by email. Returns the one-time code to pass on, until email sending is live. */
export async function inviteDriver(email: string): Promise<Result<{ token: string; email: string }>> {
  const denied = await signedIn("provider");
  if (denied) return denied;
  const parsed = z.string().trim().toLowerCase().email().max(254).safeParse(email);
  if (!parsed.success) return { ok: false, error: "Enter a valid email" };
  try {
    const invite = await api<Invitation>("/providers/me/invitations", { method: "POST", body: { email: parsed.data } });
    revalidatePath("/dashboard/provider");
    return { ok: true, data: { token: invite.token ?? "", email: invite.email } };
  } catch (error) {
    return { ok: false, error: errorMessage(error) };
  }
}

export async function acceptInvitation(token: string): Promise<Result> {
  const denied = await signedIn("driver");
  if (denied) return denied;
  const parsed = z.string().trim().min(20, "Paste the full invitation code").max(200).safeParse(token);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  return run(() => api("/drivers/me/invitations/accept", { method: "POST", body: { token: parsed.data } }), "driver");
}

export async function assignVehicle(vehicleId: string, driverId: string): Promise<Result> {
  const denied = await signedIn("provider");
  if (denied) return denied;
  if (!id.safeParse(vehicleId).success || !id.safeParse(driverId).success) return { ok: false, error: "Choose a vehicle and a driver" };
  return run(() => api("/providers/me/assignments", { method: "POST", body: { vehicleId, driverId } }), "provider");
}

/** Sets the company's default driver pay as a percentage of its share of each fare. */
export async function setDriverPay(percent: number): Promise<Result> {
  const denied = await signedIn("provider");
  if (denied) return denied;
  if (!Number.isFinite(percent) || percent < 0 || percent > 100) return { ok: false, error: "Enter a percentage from 0 to 100" };
  return run(() => api("/providers/me/compensation", { method: "POST", body: { type: "PERCENT", value: Math.round(percent * 100) } }), "provider");
}

const vehicleSchema = z.object({
  categoryId: z.string().min(1).max(32),
  make: z.string().trim().min(1).max(60),
  model: z.string().trim().min(1).max(60),
  year: z.coerce.number().int(),
  vin: z.string().trim().toUpperCase(),
  licensePlate: z.string().trim().toUpperCase(),
  registrationState: z.string().trim().toUpperCase(),
  color: z.string().trim(),
  passengerCapacity: z.coerce.number().int(),
  luggageCapacity: z.coerce.number().int(),
  registrationExpiresAt: z.string(),
  insuranceProvider: z.string().trim(),
  insurancePolicyNumber: z.string().trim(),
  insuranceExpiresAt: z.string(),
});

const carSchema = vehicleSchema.omit({ categoryId: true });

/** The driver's own car: added or changed, for their fleet to add. The API validates every field. */
export async function saveDriverCar(values: Record<string, string>): Promise<Result> {
  const denied = await signedIn("driver");
  if (denied) return denied;
  const parsed = carSchema.safeParse(values);
  if (!parsed.success) return { ok: false, error: "Please fill in every field." };
  return run(() => api("/drivers/me/car", { method: "PUT", body: parsed.data }), "driver");
}

/** Takes back the driver's own car before a fleet has added it. */
export async function removeDriverCar(): Promise<Result> {
  const denied = await signedIn("driver");
  if (denied) return denied;
  return run(() => api("/drivers/me/car", { method: "DELETE" }), "driver");
}

/** Adds one of our drivers' own cars to the fleet, in the class we pick. It goes to review, assigned to that driver. */
export async function addDriverCar(carId: string, categoryId: string): Promise<Result> {
  const denied = await signedIn("provider");
  if (denied) return denied;
  if (!id.safeParse(carId).success) return { ok: false, error: "Car not found" };
  if (!id.safeParse(categoryId).success) return { ok: false, error: "Choose a vehicle class" };
  return run(() => api(`/providers/me/driver-cars/${path(carId)}/add`, { method: "POST", body: { categoryId } }), "provider");
}

/** Adds a vehicle; it goes to review before it can take rides. The API validates every field. */
export async function addVehicle(values: Record<string, string>): Promise<Result> {
  const denied = await signedIn("provider");
  if (denied) return denied;
  const parsed = vehicleSchema.safeParse(values);
  if (!parsed.success) return { ok: false, error: "Please fill in every field." };
  return run(() => api("/providers/me/vehicles", { method: "POST", body: parsed.data }), "provider");
}

/** Changes a car's details. Any change sends it to admin review until approved again. */
export async function updateVehicle(vehicleId: string, values: Record<string, string>): Promise<Result> {
  const denied = await signedIn("provider");
  if (denied) return denied;
  if (!id.safeParse(vehicleId).success) return { ok: false, error: "Vehicle not found" };
  const parsed = vehicleSchema.safeParse(values);
  if (!parsed.success) return { ok: false, error: "Please fill in every field." };
  const result = await run(() => api(`/providers/me/vehicles/${path(vehicleId)}`, { method: "PATCH", body: parsed.data }), "provider");
  if (result.ok) revalidatePath(`/dashboard/provider/vehicles/${vehicleId}`);
  return result;
}

const companySchema = z.object({
  displayName: z.string().trim().min(2, "At least 2 characters").max(200),
  legalName: z.string().trim().min(2, "At least 2 characters").max(200),
  ein: z.string().trim().regex(/^\d{2}-?\d{7}$/, "EIN as 12-3456789"),
  addressLine: z.string().trim().min(3, "Enter the street address").max(200),
  city: z.string().trim().min(2, "Enter the city").max(100),
  state: z.string().trim().toUpperCase().regex(/^[A-Z]{2}$/, "2-letter state"),
  postalCode: z.string().trim().regex(/^\d{5}(-\d{4})?$/, "US ZIP code"),
  phone: z.string().trim().regex(/^\+[1-9]\d{6,14}$/, "Use +1 then the number, e.g. +12025550123"),
  tcpPermitNumber: z.string().trim().toUpperCase().regex(/^[A-Z0-9-]{3,20}$/, "Enter the TCP permit number, like TCP0012345"),
}).partial();

/** Updates the company's registration details. Empty fields are left as they are. */
export async function updateCompany(values: Record<string, string>): Promise<Result> {
  const denied = await signedIn("provider");
  if (denied) return denied;
  const filled = Object.fromEntries(Object.entries(values).filter(([, v]) => v.trim() !== ""));
  const parsed = companySchema.safeParse(filled);
  if (!parsed.success) return { ok: false, error: "Please check the highlighted fields.", fields: Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message])) };
  if (!Object.keys(parsed.data).length) return { ok: false, error: "Fill in at least one field." };
  return run(() => api("/providers/me", { method: "PATCH", body: parsed.data }), "provider");
}

const futureDay = (what: string) =>
  z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose the expiry date")
    .refine((v) => v > new Date().toISOString().slice(0, 10), `${what} expiry must be a future date`);

const papersSchema = z.object({
  registrationExpiresAt: futureDay("Registration"),
  insuranceProvider: z.string().trim().min(2, "Enter the insurer").max(120),
  insurancePolicyNumber: z.string().trim().min(3, "Enter the policy number").max(60),
  insuranceExpiresAt: futureDay("Insurance"),
});

/** Renews a vehicle's registration and insurance. A vehicle in service stays in service. */
export async function renewPapers(vehicleId: string, values: Record<string, string>): Promise<Result> {
  const denied = await signedIn("provider");
  if (denied) return denied;
  if (!id.safeParse(vehicleId).success) return { ok: false, error: "Vehicle not found" };
  const parsed = papersSchema.safeParse(values);
  if (!parsed.success) return { ok: false, error: "Please check the highlighted fields.", fields: Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message])) };
  return run(() => api(`/providers/me/vehicles/${path(vehicleId)}/papers`, { method: "PATCH", body: parsed.data }), "provider");
}

const licenseSchema = z.object({
  licenseNumber: z.string().trim().min(4, "Enter your license number").max(32),
  licenseState: z.string().trim().toUpperCase().regex(/^[A-Z]{2}$/, "2-letter state"),
  licenseExpiresAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose the expiry date"),
});

/** Updates the driver's license. Changing it after approval or rejection sends the profile back for review. */
export async function updateLicense(values: Record<string, string>): Promise<Result> {
  const denied = await signedIn("driver");
  if (denied) return denied;
  const parsed = licenseSchema.safeParse(values);
  if (!parsed.success) return { ok: false, error: "Please check the highlighted fields.", fields: Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message])) };
  return run(() => api("/drivers/me", { method: "PATCH", body: parsed.data }), "driver");
}

/** Dollars typed in a form, as whole cents. */
const dollars = (max: number) => z.coerce.number().min(0, "Can't be negative").max(max, `At most $${max}`).transform((v) => Math.round(v * 100));

/** Admin: take the full fare upfront, or a deposit % with the balance charged after the ride. */
export async function updatePaymentSettings(partialPaymentEnabled: boolean, depositPercent: number, commissionPercent?: number): Promise<Result> {
  const denied = await signedIn("admin");
  if (denied) return denied;
  if (!Number.isInteger(depositPercent) || depositPercent < 10 || depositPercent > 90) return { ok: false, error: "Enter a deposit from 10% to 90%" };
  if (commissionPercent !== undefined && (!Number.isInteger(commissionPercent) || commissionPercent < 0 || commissionPercent > 50)) return { ok: false, error: "Enter a commission from 0% to 50%" };
  return run(() => api("/admin/settings", { method: "PATCH", body: { partialPaymentEnabled, depositPercent, ...(commissionPercent !== undefined ? { commissionPercent } : {}) } }), "admin");
}

/** Admin: what a rider pays to cancel after a driver accepts, and how long before pickup it stays free. New bookings only. */
export async function updateCancellationPolicy(cancelFeePercent: number, freeCancelHours: number): Promise<Result> {
  const denied = await signedIn("admin");
  if (denied) return denied;
  if (!Number.isInteger(cancelFeePercent) || cancelFeePercent < 0 || cancelFeePercent > 100) return { ok: false, error: "Enter a fee from 0% to 100%" };
  if (!Number.isInteger(freeCancelHours) || freeCancelHours < 0 || freeCancelHours > 72) return { ok: false, error: "Enter 0 to 72 hours" };
  return run(() => api("/admin/settings", { method: "PATCH", body: { cancelFeePercent, freeCancelHours } }), "admin");
}

const trustFactsSchema = z
  .array(z.string().trim().min(2, "Each fact needs at least 2 characters").max(60, "Keep each fact to 60 characters or fewer"))
  .max(12, "At most 12 facts");

/** Admin: the facts that scroll under the home page hero. An empty list goes back to the built-in facts. */
export async function updateTrustFacts(facts: string[]): Promise<Result> {
  const denied = await signedIn("admin");
  if (denied) return denied;
  const parsed = trustFactsSchema.safeParse(facts);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const result = await run(() => api("/admin/site-content", { method: "PATCH", body: { trustFacts: parsed.data } }), "admin");
  if (result.ok) updateTag(SITE_CONTENT_TAG);
  return result;
}

/** Admin: the highlight colour on every page. "default" goes back to the built-in green. */
export async function updateAccentColor(accent: Accent): Promise<Result> {
  const denied = await signedIn("admin");
  if (denied) return denied;
  if (accent !== "default" && !isSavedAccent(accent)) return { ok: false, error: "Pick one of the listed colours" };
  const result = await run(() => api("/admin/site-theme", { method: "PATCH", body: { accentColor: accent === "default" ? null : accent } }), "admin");
  if (result.ok) updateTag(SITE_CONTENT_TAG);
  return result;
}

const pricingSchema = z.object({
  baseFareCents: dollars(500),
  minimumFareCents: dollars(500),
  /** Blank: the class isn't offered by the hour. */
  hourlyRateCents: z.union([z.literal("").transform(() => null), dollars(1000).refine((c) => c >= 100, "An hourly rate is at least $1")]),
  perKmBandCents: z.array(dollars(20)).min(1, "Add at least one band").max(20, "Up to 20 bands"),
});

/** Sets a vehicle class's base fare, minimum fare and per-km band rates. The API audits every change. */
export async function updatePricing(categoryId: string, values: { baseFare: string; minimumFare: string; bands: string[]; hourlyRate: string }): Promise<Result> {
  const denied = await signedIn("admin");
  if (denied) return denied;
  const parsed = pricingSchema.safeParse({ baseFareCents: values.baseFare, minimumFareCents: values.minimumFare, perKmBandCents: values.bands, hourlyRateCents: values.hourlyRate.trim() });
  if (!id.safeParse(categoryId).success || !parsed.success) {
    return { ok: false, error: parsed.error?.issues[0]?.message ?? "Please check the rates." };
  }
  const result = await run(() => api(`/admin/vehicle-categories/${path(categoryId)}`, { method: "PATCH", body: parsed.data }), "admin");
  if (result.ok) updateTag(CATALOG_TAG);
  return result;
}

const className = z.string().trim().min(2, "Give the class a name").max(60, "Keep the name under 60 characters");

const displaySchema = z.object({
  name: className,
  description: z.string().trim().min(2, "Add a short description").max(300, "Keep the description under 300 characters"),
  examples: z.string().trim().max(200, "Keep the examples under 200 characters"),
  etaLabel: z.string().trim().max(20, "Keep the wait time short, e.g. 5 min"),
  passengers: z.coerce.number().int().min(1, "At least 1 passenger").max(16, "At most 16 passengers"),
  luggage: z.coerce.number().int().min(0).max(16, "At most 16 bags"),
  imageAlt: z.string().trim().max(200, "Keep the photo description under 200 characters"),
  photoCredit: z.string().trim().max(100, "Keep the credit under 100 characters"),
});

/** What the website shows for a vehicle class: text, capacity and photo details. */
export async function updateCategoryDisplay(categoryId: string, values: Record<string, string | number>): Promise<Result> {
  const denied = await signedIn("admin");
  if (denied) return denied;
  const parsed = displaySchema.safeParse(values);
  if (!id.safeParse(categoryId).success || !parsed.success) return { ok: false, error: parsed.error?.issues[0]?.message ?? "Please check the form." };
  const result = await run(() => api(`/admin/vehicle-categories/${path(categoryId)}`, { method: "PATCH", body: parsed.data }), "admin");
  if (result.ok) updateTag(CATALOG_TAG);
  return result;
}

const newCategorySchema = displaySchema.pick({ name: true, description: true, passengers: true, luggage: true }).extend({
  baseFareCents: dollars(500),
  perKmCents: dollars(20),
  minimumFareCents: dollars(500),
});

/** A class id from its name: "Executive SUV" → "executive-suv", made unique against `taken`. */
function classId(name: string, taken: string[]) {
  let base = name.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 28).replace(/-+$/, "");
  if (!/^[a-z][a-z0-9-]+$/.test(base)) base = `class-${base}`.replace(/-+$/, "").slice(0, 28);
  let id = base;
  for (let n = 2; taken.includes(id); n++) id = `${base}-${n}`;
  return id;
}

/**
 * Adds a vehicle class. It starts hidden from riders, so the admin can add its
 * photo and check its prices before showing it. The API audits it.
 */
export async function createCategory(values: Record<string, string>): Promise<Result<{ id: string }>> {
  const denied = await signedIn("admin");
  if (denied) return denied;
  const parsed = newCategorySchema.safeParse(values);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const { perKmCents, ...rest } = parsed.data;
  try {
    const existing = await api<Category[]>("/admin/vehicle-categories");
    if (existing.some((c) => c.name.trim().toLowerCase() === rest.name.toLowerCase())) return { ok: false, error: `There's already a class called ${rest.name}.` };
    const id = classId(rest.name, existing.map((c) => c.id));
    const sortOrder = Math.min(1000, Math.max(0, ...existing.map((c) => c.sortOrder ?? 0)) + 1);
    await api("/admin/vehicle-categories", { method: "POST", body: { id, ...rest, perKmBandCents: [perKmCents], active: false, sortOrder } });
    updateTag(CATALOG_TAG);
    revalidatePath("/dashboard/admin");
    return { ok: true, data: { id } };
  } catch (e) {
    return { ok: false, error: errorMessage(e), fields: e instanceof ApiError ? e.fields : undefined };
  }
}

/** Shows a vehicle class to riders, or hides it. Booked rides in it are kept. */
export async function setCategoryActive(categoryId: string, active: boolean): Promise<Result> {
  const denied = await signedIn("admin");
  if (denied) return denied;
  if (!id.safeParse(categoryId).success) return { ok: false, error: "Unknown vehicle class" };
  const result = await run(() => api(`/admin/vehicle-categories/${path(categoryId)}`, { method: "PATCH", body: { active } }), "admin");
  if (result.ok) updateTag(CATALOG_TAG);
  return result;
}

const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];

/** Uploads a vehicle class photo (form field "file"). The API stores it and checks it again. */
/** The admin overview's fares chart and figure for another range (week, month, year or all time). */
export async function loadRevenue(range: string, source: "admin" | "driver" | "provider" = "admin"): Promise<Result<{ chart: DashboardChart; stat: DashboardStat }>> {
  const path = { admin: "/admin/revenue", driver: "/drivers/me/earnings", provider: "/providers/me/earnings" }[source];
  if (!path) return { ok: false, error: "Unknown chart" };
  const denied = await signedIn(source);
  if (denied) return denied;
  if (!REVENUE_RANGES.some((r) => r.id === range)) return { ok: false, error: "Unknown range" };
  try {
    const r = await api<Revenue>(path, { query: { range, tz: await viewerTimeZone() } });
    return { ok: true, data: { chart: revenueChart(r, source), stat: revenueStat(r, source) } };
  } catch (e) {
    return { ok: false, error: errorMessage(e) };
  }
}

export async function uploadCategoryImage(categoryId: string, form: FormData): Promise<Result> {
  const denied = await signedIn("admin");
  if (denied) return denied;
  const file = form.get("file");
  if (!id.safeParse(categoryId).success || !(file instanceof File) || !file.size) return { ok: false, error: "Choose a photo to upload" };
  if (!PHOTO_TYPES.includes(file.type)) return { ok: false, error: "Upload a JPEG, PNG or WebP photo" };
  if (file.size > 4 * 1024 * 1024) return { ok: false, error: "Photos can be up to 4 MB" };
  const body = new FormData();
  body.set("file", file, file.name || "photo");
  const result = await run(() => api(`/admin/vehicle-categories/${path(categoryId)}/image`, { method: "POST", body }), "admin");
  if (result.ok) updateTag(CATALOG_TAG);
  return result;
}

// ── Fleets' car photos ──

/** Adds a photo of one of the fleet's cars (up to 6 per car; the API checks again). */
export async function uploadVehiclePhoto(vehicleId: string, form: FormData): Promise<Result> {
  const denied = await signedIn("provider");
  if (denied) return denied;
  const file = form.get("file");
  if (!id.safeParse(vehicleId).success || !(file instanceof File) || !file.size) return { ok: false, error: "Choose a photo to upload" };
  if (!PHOTO_TYPES.includes(file.type)) return { ok: false, error: "Upload a JPEG, PNG or WebP photo" };
  if (file.size > 4 * 1024 * 1024) return { ok: false, error: "Photos can be up to 4 MB" };
  const body = new FormData();
  body.set("file", file, file.name || "photo");
  const result = await run(() => api(`/providers/me/vehicles/${path(vehicleId)}/photos`, { method: "POST", body }), "provider");
  if (result.ok) revalidatePath("/dashboard/provider");
  return result;
}

/** Keeps these photos in this order (the first is the cover) and deletes the rest. */
export async function arrangeVehiclePhotos(vehicleId: string, photoIds: string[]): Promise<Result> {
  const denied = await signedIn("provider");
  if (denied) return denied;
  const ids = z.array(z.string().regex(/^[\w.-]{1,120}$/)).max(6).safeParse(photoIds);
  if (!id.safeParse(vehicleId).success || !ids.success) return { ok: false, error: "Those photos can't be saved. Reload and try again." };
  const result = await run(() => api(`/providers/me/vehicles/${path(vehicleId)}/photos`, { method: "PUT", body: { ids: ids.data } }), "provider");
  if (result.ok) revalidatePath("/dashboard/provider");
  return result;
}

// ── Owner-operators: drivers who drive their own car for themselves ──

/** Sends (or sends again) the driver's application to drive for themselves. Upload the permit and insurance first. */
export async function applyIndependent(tcpPermitNumber: string): Promise<Result> {
  const denied = await signedIn("driver");
  if (denied) return denied;
  const permit = z.string().trim().toUpperCase().regex(/^[A-Z0-9-]{3,20}$/).safeParse(tcpPermitNumber);
  if (!permit.success) return { ok: false, error: "Enter your TCP permit number, like TCP0012345", fields: { tcpPermitNumber: "Enter your TCP permit number, like TCP0012345" } };
  return run(() => api("/drivers/me/independent", { method: "PUT", body: { tcpPermitNumber: permit.data } }), "driver");
}

/** Takes back an application that hasn't been approved. */
export async function withdrawIndependent(): Promise<Result> {
  const denied = await signedIn("driver");
  if (denied) return denied;
  return run(() => api("/drivers/me/independent", { method: "DELETE" }), "driver");
}

/** New registration and insurance papers for the car in the driver's own business; it goes to review. */
export async function renewOwnPapers(values: Record<string, string>): Promise<Result> {
  const denied = await signedIn("driver");
  if (denied) return denied;
  const parsed = z.object({
    registrationExpiresAt: z.string().min(1), insuranceProvider: z.string().trim().min(2).max(120),
    insurancePolicyNumber: z.string().trim().min(3).max(60), insuranceExpiresAt: z.string().min(1),
  }).safeParse(values);
  if (!parsed.success) return { ok: false, error: "Please fill in every field." };
  return run(() => api("/drivers/me/independent/car/papers", { method: "PUT", body: parsed.data }), "driver");
}

/** Takes the driver's own car off the road for a while, or puts it back. */
export async function setOwnCarAvailability(status: "AVAILABLE" | "TEMPORARILY_UNAVAILABLE"): Promise<Result> {
  const denied = await signedIn("driver");
  if (denied) return denied;
  if (status !== "AVAILABLE" && status !== "TEMPORARILY_UNAVAILABLE") return { ok: false, error: "That isn't a status you can set." };
  return run(() => api("/drivers/me/independent/car/availability", { method: "POST", body: { status } }), "driver");
}

/** Adds a photo of the car in the driver's own business (up to 6). */
export async function uploadOwnBusinessPhoto(form: FormData): Promise<Result> {
  const denied = await signedIn("driver");
  if (denied) return denied;
  const file = form.get("file");
  if (!(file instanceof File) || !file.size) return { ok: false, error: "Choose a photo to upload" };
  if (!PHOTO_TYPES.includes(file.type)) return { ok: false, error: "Upload a JPEG, PNG or WebP photo" };
  if (file.size > 4 * 1024 * 1024) return { ok: false, error: "Photos can be up to 4 MB" };
  const body = new FormData();
  body.set("file", file, file.name || "photo");
  return run(() => api("/drivers/me/independent/car/photos", { method: "POST", body }), "driver");
}

export async function arrangeOwnBusinessPhotos(photoIds: string[]): Promise<Result> {
  const denied = await signedIn("driver");
  if (denied) return denied;
  const ids = z.array(z.string().regex(/^[\w.-]{1,120}$/)).max(6).safeParse(photoIds);
  if (!ids.success) return { ok: false, error: "Those photos can't be saved. Reload and try again." };
  return run(() => api("/drivers/me/independent/car/photos", { method: "PUT", body: { ids: ids.data } }), "driver");
}

/** An admin approves (the first time, in the class picked for their car), rejects or suspends an owner-operator. */
export async function decideOwnerOperator(driverId: string, decision: "APPROVED" | "REJECTED" | "SUSPENDED", note?: string, categoryId?: string): Promise<Result> {
  const denied = await signedIn("admin");
  if (denied) return denied;
  if (!id.safeParse(driverId).success) return { ok: false, error: "Driver not found" };
  if (!["APPROVED", "REJECTED", "SUSPENDED"].includes(decision)) return { ok: false, error: "Choose a decision" };
  const reason = note?.trim() || undefined;
  if (decision !== "APPROVED" && (!reason || reason.length < 2)) return { ok: false, error: "Give a short reason", fields: { note: "Give a short reason" } };
  if (categoryId !== undefined && !id.safeParse(categoryId).success) return { ok: false, error: "Choose a vehicle class" };
  return run(() => api(`/admin/owner-operators/${path(driverId)}/verification`, { method: "POST", body: { decision, note: reason, categoryId } }), "admin");
}

// ── Drivers' photos of their own car ──

/** Adds a photo of the driver's own car (up to 6; the API checks again). */
export async function uploadDriverCarPhoto(form: FormData): Promise<Result> {
  const denied = await signedIn("driver");
  if (denied) return denied;
  const file = form.get("file");
  if (!(file instanceof File) || !file.size) return { ok: false, error: "Choose a photo to upload" };
  if (!PHOTO_TYPES.includes(file.type)) return { ok: false, error: "Upload a JPEG, PNG or WebP photo" };
  if (file.size > 4 * 1024 * 1024) return { ok: false, error: "Photos can be up to 4 MB" };
  const body = new FormData();
  body.set("file", file, file.name || "photo");
  return run(() => api("/drivers/me/car/photos", { method: "POST", body }), "driver");
}

/** Keeps these photos of the driver's car in this order (the first is the cover) and deletes the rest. */
export async function arrangeDriverCarPhotos(photoIds: string[]): Promise<Result> {
  const denied = await signedIn("driver");
  if (denied) return denied;
  const ids = z.array(z.string().regex(/^[\w.-]{1,120}$/)).max(6).safeParse(photoIds);
  if (!ids.success) return { ok: false, error: "Those photos can't be saved. Reload and try again." };
  return run(() => api("/drivers/me/car/photos", { method: "PUT", body: { ids: ids.data } }), "driver");
}

/** Removes an uploaded photo, so the class shows its built-in one again. */
export async function removeCategoryImage(categoryId: string): Promise<Result> {
  const denied = await signedIn("admin");
  if (denied) return denied;
  if (!id.safeParse(categoryId).success) return { ok: false, error: "Unknown vehicle class" };
  const result = await run(() => api(`/admin/vehicle-categories/${path(categoryId)}/image`, { method: "DELETE" }), "admin");
  if (result.ok) updateTag(CATALOG_TAG);
  return result;
}

// ── Getting paid (Stripe Connect) ──

const payoutsPath = (role: PayoutRole) => (role === "provider" ? "/providers/me/payouts" : "/drivers/me/payouts");

/** The Stripe page to send a fleet owner or driver to: onboarding, or their Express dashboard. */
export async function stripeLink(role: PayoutRole, kind: "onboard" | "dashboard"): Promise<Result<{ url: string }>> {
  if (role !== "provider" && role !== "driver") return { ok: false, error: "That action isn't available." };
  const denied = await signedIn(role);
  if (denied) return denied;
  try {
    const { url } = await api<{ url: string }>(`${payoutsPath(role)}/${kind === "onboard" ? "onboard" : "dashboard"}`, { method: "POST" });
    // Only ever send the browser to Stripe.
    if (!/^https:\/\/([a-z0-9-]+\.)*stripe\.(com|test)\//.test(url)) return { ok: false, error: "Stripe sent back an unexpected link." };
    return { ok: true, data: { url } };
  } catch (error) {
    return { ok: false, error: errorMessage(error) };
  }
}

/** Re-checks the Stripe account (after onboarding) and sends anything owed. */
export async function refreshPayouts(role: PayoutRole): Promise<Result> {
  if (role !== "provider" && role !== "driver") return { ok: false, error: "That action isn't available." };
  const denied = await signedIn(role);
  if (denied) return denied;
  return run(() => api(`${payoutsPath(role)}/refresh`, { method: "POST" }), role);
}

/** Whether the fleet pays drivers their share through Stripe, or pays them itself. */
export async function setDriverPayOnline(on: boolean): Promise<Result> {
  const denied = await signedIn("provider");
  if (denied) return denied;
  return run(() => api("/providers/me/payouts/settings", { method: "PATCH", body: { payDriversOnline: on === true } }), "provider");
}

const fixedRouteSchema = z.object({
  name: z.string().trim().min(3, "Give the route a name, e.g. LAX to Santa Monica").max(80),
  airportCode: z.string().trim().regex(/^[A-Z]{3}$/, "Choose an airport"),
  airportLat: z.number(),
  airportLng: z.number(),
  areaName: z.string().trim().min(2, "Choose the destination area").max(120),
  areaLat: z.number({ message: "Choose the destination from the suggestions" }),
  areaLng: z.number({ message: "Choose the destination from the suggestions" }),
  areaRadiusKm: z.coerce.number().min(0.3, "The area is at least 0.3 km across").max(50, "Keep the area under 50 km"),
  pricesCents: z.record(z.string(), dollars(5000)).refine((v) => Object.keys(v).length > 0, "Set a price for at least one vehicle class"),
  bothWays: z.boolean(),
  active: z.boolean(),
});

/** Creates a fixed airport price, or (with an id) changes one. The API audits it. */
export async function saveFixedRoute(routeId: string | null, values: {
  name: string; airportCode: string; airportLat: number; airportLng: number;
  areaName: string; areaLat?: number; areaLng?: number; areaRadiusKm: string;
  prices: Record<string, string>; bothWays: boolean; active: boolean;
}): Promise<Result> {
  const denied = await signedIn("admin");
  if (denied) return denied;
  // A blank price means that class keeps normal pricing.
  const prices = Object.fromEntries(Object.entries(values.prices).filter(([, v]) => v.trim() !== ""));
  const parsed = fixedRouteSchema.safeParse({ ...values, pricesCents: prices });
  if (!parsed.success || (routeId !== null && !id.safeParse(routeId).success)) {
    return { ok: false, error: parsed.error?.issues[0]?.message ?? "Please check the form." };
  }
  const result = await run(
    () => routeId
      ? api(`/admin/fixed-routes/${path(routeId)}`, { method: "PATCH", body: parsed.data })
      : api("/admin/fixed-routes", { method: "POST", body: parsed.data }),
    "admin",
  );
  if (result.ok) updateTag(CATALOG_TAG);
  return result;
}

export async function deleteFixedRoute(routeId: string): Promise<Result> {
  const denied = await signedIn("admin");
  if (denied) return denied;
  if (!id.safeParse(routeId).success) return { ok: false, error: "Unknown route" };
  const result = await run(() => api(`/admin/fixed-routes/${path(routeId)}`, { method: "DELETE" }), "admin");
  if (result.ok) updateTag(CATALOG_TAG);
  return result;
}

/** Hourly bookings: on or off, and the hours riders may book. The API audits it. */
export async function updateHourlySettings(values: { enabled: boolean; minHours: number; maxHours: number }): Promise<Result> {
  const denied = await signedIn("admin");
  if (denied) return denied;
  const parsed = z.object({
    enabled: z.boolean(),
    minHours: z.number().int().min(1, "At least 1 hour").max(24, "At most 24 hours"),
    maxHours: z.number().int().min(1, "At least 1 hour").max(24, "At most 24 hours"),
  }).refine((v) => v.minHours <= v.maxHours, "The minimum can't be more than the maximum").safeParse(values);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const result = await run(() => api("/admin/hourly-settings", { method: "PATCH", body: parsed.data }), "admin");
  if (result.ok) updateTag(CATALOG_TAG);
  return result;
}

/** Child car seats: what each seat adds to a booking, in cents (0 is free). The API audits it. */
export async function updateChildSeatFee(feeCents: number): Promise<Result> {
  const denied = await signedIn("admin");
  if (denied) return denied;
  const parsed = z.number().int("Use whole cents").min(0, "The fee can't be negative").max(10_000, "At most $100 a seat").safeParse(feeCents);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const result = await run(() => api("/admin/child-seat-settings", { method: "PATCH", body: { feeCents: parsed.data } }), "admin");
  if (result.ok) updateTag(CATALOG_TAG);
  return result;
}

/**
 * Money back to the rider after the ride, in dollars as typed. `takeBack`: the
 * fleet and driver give their share back from their payouts. The API audits
 * it and emails the rider.
 */
export async function refundRide(bookingId: string, values: { dollars: string; reason: string; takeBack: boolean }): Promise<Result> {
  const denied = await signedIn("admin");
  if (denied) return denied;
  if (!id.safeParse(bookingId).success) return { ok: false, error: "Unknown ride" };
  const parsed = z.object({
    dollars: z.string().trim().regex(/^\d+(\.\d{1,2})?$/, "Enter an amount like 12.50"),
    reason: z.string().trim().min(3, "Say why, for the rider and the records").max(500),
    takeBack: z.boolean(),
  }).safeParse(values);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const amountCents = Math.round(Number(parsed.data.dollars) * 100);
  if (amountCents < 1) return { ok: false, error: "Enter an amount above $0" };
  const result = await run(() => api(`/admin/bookings/${encodeURIComponent(bookingId)}/refund`, {
    method: "POST", body: { amountCents, reason: parsed.data.reason, takeBack: parsed.data.takeBack },
  }), "admin");
  if (result.ok) revalidatePath(`/dashboard/admin/rides/${bookingId}`);
  return result;
}

/** Fleets: whether they must hold a CPUC TCP permit. The API audits it. */
export async function updateFleetRules(fleetTcpRequired: boolean): Promise<Result> {
  const denied = await signedIn("admin");
  if (denied) return denied;
  return run(() => api("/admin/fleet-rules", { method: "PATCH", body: { fleetTcpRequired: fleetTcpRequired === true } }), "admin");
}

/** Pickups: free waiting (airport and elsewhere) and where riders meet drivers at each airport. The API audits it. */
export async function updatePickupSettings(values: { airportWaitMinutes: number; standardWaitMinutes: number; airportNotes: Record<string, string> }): Promise<Result> {
  const denied = await signedIn("admin");
  if (denied) return denied;
  const parsed = z.object({
    airportWaitMinutes: z.number().int("Use whole minutes").min(0, "Can't be negative").max(180, "At most 180 minutes at airports"),
    standardWaitMinutes: z.number().int("Use whole minutes").min(0, "Can't be negative").max(60, "At most 60 minutes for other pickups"),
    airportNotes: z.record(z.string().regex(/^[A-Z]{3}$/), z.string().trim().max(500, "Keep each meeting note under 500 characters")),
  }).safeParse(values);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const result = await run(() => api("/admin/pickup-settings", { method: "PATCH", body: parsed.data }), "admin");
  if (result.ok) updateTag(CATALOG_TAG);
  return result;
}

/** Admin: put a driver and one of their cars on a ride that has none. */
/** Gives a ride to a driver and car, or moves it to another: admins for any ride, a fleet for open rides and its own. */
export async function assignDriver(bookingId: string, driverId: string, vehicleId: string, scope: "admin" | "provider" = "admin", seatsConfirmed = false): Promise<Result> {
  const denied = await signedIn(scope);
  if (denied) return denied;
  if (![bookingId, driverId, vehicleId].every((v) => id.safeParse(v).success)) return { ok: false, error: "Choose a driver" };
  const url = scope === "admin" ? `/admin/bookings/${path(bookingId)}/assign` : `/providers/me/bookings/${path(bookingId)}/assign`;
  const res = await run(() => api(url, { method: "POST", body: { driverId, vehicleId, ...(seatsConfirmed && { seatsConfirmed: true }) } }), scope);
  if (res.ok) {
    revalidatePath(`/dashboard/${scope}/rides/${bookingId}`);
    if (scope === "provider") revalidatePath("/dashboard/provider");
  }
  return res;
}

const editSchema = z.object({
  /** The new pickup time on the pickup's clock; both empty to keep it. */
  date: z.union([z.literal(""), z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a date")]),
  time: z.union([z.literal(""), z.string().regex(/^\d{2}:\d{2}$/, "Choose a time")]),
  zone: z.string().min(1).max(64).refine((z) => { try { new Intl.DateTimeFormat("en-US", { timeZone: z }); return true; } catch { return false; } }, "Unknown time zone"),
  notes: z.string().trim().max(500, "Keep the note to 500 characters"),
  passengerName: z.string().trim().max(120),
  passengerPhone: z.string().trim().max(40),
});

/** Admin: change a ride for a rider who called in (time, note, passenger). The API says what can't change any more. */
export async function editBooking(bookingId: string, raw: z.input<typeof editSchema>, was: { scheduledAt: string; notes: string; passengerName: string; passengerPhone: string }): Promise<Result> {
  const denied = await signedIn("admin");
  if (denied) return denied;
  if (!id.safeParse(bookingId).success) return { ok: false, error: "Unknown ride" };
  const parsed = editSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the form" };
  const v = parsed.data;
  if (!!v.passengerName !== !!v.passengerPhone) return { ok: false, error: "Give the passenger's name and phone, or leave both empty" };
  const { zonedInstant } = await import("@/lib/pickup-time");
  const at = v.date && v.time ? zonedInstant(v.date, v.time, v.zone).toISOString() : null;
  const body: Record<string, unknown> = {};
  if (at && Date.parse(at) !== Date.parse(was.scheduledAt)) body.scheduledAt = at;
  if (v.notes !== was.notes) body.notes = v.notes || null;
  if (v.passengerName !== was.passengerName || v.passengerPhone !== was.passengerPhone) body.passenger = v.passengerName ? { name: v.passengerName, phone: v.passengerPhone } : null;
  if (!Object.keys(body).length) return { ok: false, error: "Nothing changed" };
  const res = await run(() => api(`/admin/bookings/${path(bookingId)}`, { method: "PATCH", body }), "admin");
  if (res.ok) revalidatePath(`/dashboard/admin/rides/${bookingId}`);
  return res;
}

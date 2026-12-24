"use server";

import { z } from "zod";
import { api, errorMessage } from "@/lib/api/server";
import type { AdminDriver, AdminProvider, AuditEntry, Booking, BookingEvent, Category, Page, PayoutItem, Vehicle } from "@/lib/api/types";
import { getSessionUser } from "@/lib/auth/session";
import type { Role } from "@/lib/auth/roles";
import { getFleet, toVehicleCategory } from "@/lib/catalog";
import { BOOKING_STATUS, when } from "@/lib/format";
import { viewerTimeZone } from "@/lib/time-zone";
import type { Result } from "./actions";
import { adminBookingItem, adminRows, auditRow, classPhotos, type ClassPhotos, customerRideRow, driverPastRow, fleetBookingRow, payoutRow } from "./rows";
import type { DashboardRow, ListSource, TimelineStep, WorkItem } from "./types";

/** Rows fetched per request; the list shows 10 at a time. */
const PAGE = 20;

const text = z.string().trim().max(80).optional();
/** What a list may send: its cursor, search, month and filter values (API query names). */
const paramsSchema = z.object({
  cursor: z.string().max(64).optional(),
  q: text, from: text, to: text, status: text, state: text, kind: text, action: text, payeeType: text,
  driverId: text, vehicleId: text, categoryId: text, providerId: text,
}).strict();
export type ListParams = z.infer<typeof paramsSchema>;

type Source = { role: Role; load: (query: Record<string, string | number>, tz: string) => Promise<{ rows: DashboardRow[]; nextCursor: string | null }> };

/** A page of rides; each row shows its car, or its class photo when it has no car. */
const rides = (path: string, row: (b: Booking, tz: string, photos: ClassPhotos) => DashboardRow, extra: Record<string, string> = {}) =>
  async (query: Record<string, string | number>, tz: string) => {
    const [page, classes] = await Promise.all([api<Page<Booking>>(path, { query: { ...extra, ...query } }), getFleet()]);
    const photos = classPhotos(classes);
    return { rows: page.items.map((b) => row(b, tz, photos)), nextCursor: page.nextCursor };
  };
const riderRow = (b: Booking, _tz: string, photos: ClassPhotos) => customerRideRow(b, photos);

const payouts = (path: string, role: "driver" | "provider" | "admin") =>
  async (query: Record<string, string | number>) => {
    const page = await api<Page<PayoutItem>>(path, { query });
    return { rows: page.items.map((i) => payoutRow(i, role)), nextCursor: page.nextCursor };
  };

/** What the admin's people and vehicle rows need: class photos and the fleets' cars. */
async function adminContext(tz: string) {
  const [categories, vehicles] = await Promise.all([
    api<Category[]>("/admin/vehicle-categories"),
    api<Page<Vehicle>>("/admin/vehicles", { query: { limit: 100 } }),
  ]);
  return adminRows({ tz, photos: classPhotos(categories.map(toVehicleCategory)), vehicles: vehicles.items });
}

const SOURCES: Record<ListSource, Source> = {
  "customer.rides": { role: "customer", load: rides("/bookings", riderRow) },
  "customer.receipts": { role: "customer", load: rides("/bookings", riderRow, { state: "done" }) },
  "driver.history": { role: "driver", load: rides("/jobs/mine", driverPastRow, { scope: "past" }) },
  "driver.payouts": { role: "driver", load: payouts("/drivers/me/payouts/history", "driver") },
  "provider.bookings": { role: "provider", load: rides("/providers/me/bookings", fleetBookingRow) },
  "provider.payouts": { role: "provider", load: payouts("/providers/me/payouts/history", "provider") },
  "admin.payouts": { role: "admin", load: payouts("/admin/payouts/list", "admin") },
  "admin.audit": {
    role: "admin",
    load: async (query, tz) => {
      const page = await api<Page<AuditEntry>>("/admin/audit-logs", { query });
      return { rows: page.items.map((a) => auditRow(a, tz)), nextCursor: page.nextCursor };
    },
  },
  "admin.drivers": {
    role: "admin",
    load: async (query, tz) => {
      const [page, build] = await Promise.all([api<Page<AdminDriver>>("/admin/drivers", { query }), adminContext(tz)]);
      return { rows: page.items.map(query.status === "PENDING" ? build.pendingDriver : build.driver), nextCursor: page.nextCursor };
    },
  },
  "admin.providers": {
    role: "admin",
    load: async (query, tz) => {
      const [page, build] = await Promise.all([api<Page<AdminProvider>>("/admin/providers", { query }), adminContext(tz)]);
      return { rows: page.items.map(query.status === "PENDING" ? build.pendingFleet : build.fleet), nextCursor: page.nextCursor };
    },
  },
  "admin.vehicles": {
    role: "admin",
    load: async (query, tz) => {
      const [page, build] = await Promise.all([api<Page<Vehicle>>("/admin/vehicles", { query }), adminContext(tz)]);
      return { rows: page.items.map(query.status === "PENDING_VERIFICATION" ? build.pendingVehicle : build.vehicle), nextCursor: page.nextCursor };
    },
  },
};

/** The next page of a dashboard list, or its first page for a new search or filter. */
export async function loadRows(source: ListSource, raw: ListParams): Promise<Result<{ rows: DashboardRow[]; nextCursor: string | null }>> {
  const src = SOURCES[source];
  if (!src) return { ok: false, error: "Unknown list" };
  const user = await getSessionUser();
  if (!user) return { ok: false, error: "Your session has ended. Please sign in again." };
  if (user.role !== src.role) return { ok: false, error: "Your account can't see that list." };
  const parsed = paramsSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "That search couldn't be used." };
  const query: Record<string, string | number> = { limit: PAGE };
  for (const [k, v] of Object.entries(parsed.data)) if (v) query[k] = v;
  try {
    return { ok: true, data: await src.load(query, await viewerTimeZone()) };
  } catch (e) {
    return { ok: false, error: errorMessage(e) };
  }
}

/** Where each role reads a ride's steps; the API only answers for rides the user may see. */
const EVENTS: Record<Role, (id: string) => string> = {
  customer: (id) => `/bookings/${id}/events`,
  driver: (id) => `/jobs/${id}/events`,
  provider: (id) => `/providers/me/bookings/${id}/events`,
  admin: (id) => `/admin/bookings/${id}/events`,
};

/** A ride's steps, oldest first, for its details panel. */
export async function loadTimeline(bookingId: string): Promise<Result<TimelineStep[]>> {
  if (!z.string().min(1).max(64).safeParse(bookingId).success) return { ok: false, error: "Unknown ride" };
  const user = await getSessionUser();
  if (!user) return { ok: false, error: "Your session has ended. Please sign in again." };
  try {
    const [events, tz] = await Promise.all([api<BookingEvent[]>(EVENTS[user.role](encodeURIComponent(bookingId))), viewerTimeZone()]);
    return {
      ok: true,
      data: events.map((e) => ({
        label: BOOKING_STATUS[e.toStatus],
        at: when(e.createdAt, tz),
        by: e.actor ? `${e.actor.name}${e.actor.role === "ADMIN" ? " (Rezerve)" : ""}` : undefined,
        note: e.note ?? undefined,
      })),
    };
  } catch (e) {
    return { ok: false, error: errorMessage(e) };
  }
}

/** The admin's booking cards for a search, a month, one driver or fleet, or the next older page. */
export async function loadWork(raw: ListParams): Promise<Result<{ items: WorkItem[]; nextCursor: string | null }>> {
  const user = await getSessionUser();
  if (!user) return { ok: false, error: "Your session has ended. Please sign in again." };
  if (user.role !== "admin") return { ok: false, error: "Your account can't see bookings." };
  const parsed = paramsSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "That search couldn't be used." };
  const query: Record<string, string | number> = { limit: 50 };
  for (const [k, v] of Object.entries(parsed.data)) if (v) query[k] = v;
  try {
    const [page, categories, tz] = await Promise.all([
      api<Page<Booking>>("/admin/bookings", { query }),
      api<Category[]>("/admin/vehicle-categories"),
      viewerTimeZone(),
    ]);
    const photos = classPhotos(categories.map(toVehicleCategory));
    return { ok: true, data: { items: page.items.map((b) => adminBookingItem(b, tz, photos)), nextCursor: page.nextCursor } };
  } catch (e) {
    return { ok: false, error: errorMessage(e) };
  }
}


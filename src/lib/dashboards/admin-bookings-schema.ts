import "server-only";
import { z } from "zod";

const text = z.string().trim().max(80).optional();
const id = z.string().min(1).max(64).optional();
const instant = z.iso.datetime({ offset: true }).optional();

/** The admin Bookings page's filters, as the API takes them (see admin-bookings.ts). */
const filters = {
  q: text, from: instant, to: instant, urgent: z.literal("1").optional(),
  categoryId: id, providerId: id, driverId: id, customerId: id, vehicleId: id,
  status: z.string().regex(/^[A-Z_]{3,30}$/).optional(),
  tripType: z.enum(["ONE_WAY", "ROUND_TRIP", "HOURLY"]).optional(),
  timing: z.enum(["SCHEDULED", "IMMEDIATE"]).optional(),
  payment: z.enum(["paid", "unpaid", "balance-due", "refunded", "disputed"]).optional(),
  airport: z.string().regex(/^[A-Z]{3}$/).optional(),
};
const tabAndSort = {
  tab: z.enum(["needs-driver", "upcoming", "live", "done", "cancelled"]).optional(),
  sort: z.enum(["pickup-asc", "pickup-desc", "booked-desc", "fare-desc"]).optional(),
};

export const adminListSchema = z.object({ ...filters, ...tabAndSort, cursor: id }).strict();
export const adminCountsSchema = z.object({ ...filters, dayFrom: instant, dayTo: instant }).strict();
export const adminExportSchema = z.object({ ...filters, ...tabAndSort }).strict();

import "server-only";
import type {
  AdminCustomer, AdminDriver, AdminProvider, AdminSafetyReport, AuditEntry, Booking, BookingStatus, OnboardingDocument, PayoutItem, Payouts, Vehicle,
} from "@/lib/api/types";
import { SAFETY_STATUS } from "@/lib/safety/categories";
import { DOCUMENTS, type DocumentType } from "@/lib/onboarding/files";
import { BOOKING_STATUS, day, money, shortPlace, VEHICLE_STATUS, VERIFICATION, when } from "@/lib/format";
import type { VehicleCategory, VehicleCategoryId } from "@/types";
import { absoluteMediaUrl } from "@/lib/catalog";
import { draftToParams } from "@/lib/booking";
import type { DashboardRow, ListFilter, PayoutRole, RideStage, RowAction, RowButton, Spotlight, WorkItem } from "./types";
import { pickupWhen } from "@/lib/pickup-time";

/** Building blocks for the dashboards' rows and details panels, shared by the first load (load.ts) and "Show more" (lists.ts). */

// ── Shared helpers ──

export const ART: VehicleCategoryId[] = ["economy", "comfort", "premium", "suv", "luxury", "van"];
export const art = (categoryId: string): VehicleCategoryId => (ART.includes(categoryId as VehicleCategoryId) ? (categoryId as VehicleCategoryId) : "comfort");

export const PAINT = { pearl: "#e9e9e4", graphite: "#34373c", silver: "#a9adb2", onyx: "#1e2024", forest: "#2f5d46", ember: "#a23b2d", ocean: "#2f5f8f" };
export const CLASS_PAINT: Record<VehicleCategoryId, string> = { economy: PAINT.ocean, comfort: PAINT.silver, premium: PAINT.onyx, suv: PAINT.forest, luxury: PAINT.graphite, van: PAINT.pearl };

/** A paint colour for the vehicle illustration, from the vehicle's colour name. */
export function paint(color?: string, categoryId = "comfort") {
  const c = (color ?? "").toLowerCase();
  if (/black/.test(c)) return PAINT.onyx;
  if (/white|pearl|ivory/.test(c)) return PAINT.pearl;
  if (/silver|gr[ae]y/.test(c)) return PAINT.silver;
  if (/blue|navy/.test(c)) return PAINT.ocean;
  if (/red|maroon|burgundy/.test(c)) return PAINT.ember;
  if (/green/.test(c)) return PAINT.forest;
  return color ? PAINT.graphite : CLASS_PAINT[art(categoryId)];
}

export const route = (b: { pickupAddress: string; dropoffAddress: string; tripType?: string; hours?: number | null }) =>
  b.tripType === "HOURLY" ? `${shortPlace(b.pickupAddress)} · by the hour${b.hours ? `, ${b.hours} h` : ""}` : `${shortPlace(b.pickupAddress)} to ${shortPlace(b.dropoffAddress)}`;
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
export const fareOf = (b: Booking) => b.finalFareCents ?? b.quotedFareCents;

/** Statuses where a ride is still to come or under way. */
export const LIVE: BookingStatus[] = ["PENDING", "SEARCHING", "AWAITING_PROVIDER", "DRIVER_ASSIGNED", "CONFIRMED", "DRIVER_EN_ROUTE", "DRIVER_ARRIVED", "IN_PROGRESS"];
export const DONE: BookingStatus[] = ["COMPLETED", "PAYMENT_PENDING", "PAID"];

/** Totals per month for the last six months, oldest first. */
export function monthly(rows: { at: string; value: number }[], tz: string) {
  const label = (d: Date) => d.toLocaleDateString("en-US", { month: "short", timeZone: tz });
  const now = new Date();
  const months = Array.from({ length: 6 }, (_, i) => label(new Date(now.getFullYear(), now.getMonth() - 5 + i, 15)));
  const totals = new Map(months.map((m) => [m, 0]));
  const cutoff = new Date(now.getFullYear(), now.getMonth() - 5, 1).getTime();
  for (const r of rows) if (new Date(r.at).getTime() >= cutoff) totals.set(label(new Date(r.at)), (totals.get(label(new Date(r.at))) ?? 0) + r.value);
  return months.map((m) => ({ label: m, value: Math.round((totals.get(m) ?? 0) * 100) / 100 }));
}

/** Each class's photo (uploaded by an admin, or the built-in one), by class id. */
export const classPhotos = (classes: VehicleCategory[]) =>
  new Map(classes.filter((c) => c.image).map((c) => [c.id, { src: c.image, alt: c.imageAlt || `${c.name} vehicle` }]));

/** A car's cover photo (the first the fleet uploaded), as a URL the browser can load. */
export const coverOf = (car: { photos?: { url: string }[] } | null | undefined) => absoluteMediaUrl(car?.photos?.[0]?.url) ?? undefined;
export type ClassPhotos = ReturnType<typeof classPhotos>;

/** A booking's picture: its car's cover photo, else its class photo (no car yet, or none uploaded). */
export const bookingImage = (b: Booking, photos?: ClassPhotos) => coverOf(b.vehicle) ?? photos?.get(b.category.id)?.src;

/** Where each dashboard opens a ride in full. Riders have their own ride page. */
export const rideHref = (role: "customer" | "driver" | "provider" | "admin", id: string) =>
  role === "customer" ? `/rides/${id}` : `/dashboard/${role}/rides/${id}`;

/** The car's own cover photo, else its class photo. */
export const carPhoto = (car: { photos?: { url: string }[]; make: string; model: string } | null | undefined, classPhoto: WorkItem["photo"]): WorkItem["photo"] => {
  const cover = coverOf(car);
  return cover && car ? { src: cover, alt: `${car.make} ${car.model}` } : classPhoto;
};


// ── Admin ──

/** "45 min", "2 h 5 min", "43 h". */
export const minutes = (m: number) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}`);

/** Rows with an empty value are left out. */
export const rows = (pairs: [string, string | null | undefined | false][]): [string, string][] =>
  pairs.filter((p): p is [string, string] => !!p[1]);

/** "1 Main St, Arlington, VA 22201", or null when nothing is filled in. */
export const address = (a: { addressLine: string | null; city: string | null; state: string | null; postalCode: string | null }) =>
  [a.addressLine, a.city, [a.state, a.postalCode].filter(Boolean).join(" ")].filter(Boolean).join(", ") || null;

export const carName = (v: { year: number; make: string; model: string }) => `${v.year} ${v.make} ${v.model}`;

/** Where the admin opens each record in full. */
export const adminHref = {
  driver: (id: string) => `/dashboard/admin/drivers/${id}`,
  fleet: (id: string) => `/dashboard/admin/fleets/${id}`,
  vehicle: (id: string) => `/dashboard/admin/vehicles/${id}`,
  rider: (id: string) => `/dashboard/admin/riders/${id}`,
};

/** Documents each role must upload, for the "not uploaded yet" note in admin review. */
export const ROLE_DOCS: Record<"driver" | "provider", DocumentType[]> = {
  driver: ["LICENSE_FRONT", "LICENSE_BACK", "INSURANCE", "SELFIE"],
  provider: ["BUSINESS_REGISTRATION", "EIN_LETTER", "INSURANCE", "OWNER_ID", "SELFIE"],
};
/** A fleet's required documents: the TCP permit too, while the platform requires one. */
export const fleetDocs = (p: { tcpPermitRequired?: boolean }): DocumentType[] =>
  p.tcpPermitRequired ? [...ROLE_DOCS.provider, "TCP_PERMIT"] : ROLE_DOCS.provider;

/** Links to someone's registration documents, for the admin reviewing them (served by /api/documents). */
export function docLinks(docs: OnboardingDocument[] = []) {
  return docs.map((doc) => ({
    label: `View ${DOCUMENTS[doc.type].label}${doc.expiresAt ? ` (expires ${day(doc.expiresAt)})` : ""}`,
    href: `/api/documents/${doc.id}`,
  }));
}

/** The driver's or owner's uploaded selfie, shown through the signed-in documents route. */
export function selfieOf(docs: OnboardingDocument[] = []) {
  const doc = docs.find((d) => d.type === "SELFIE");
  return doc ? `/api/documents/${doc.id}` : undefined;
}

/** Says which required documents haven't been uploaded yet. */
export function missingDocsNote(docs: OnboardingDocument[] = [], required: DocumentType[]) {
  const has = new Set(docs.map((doc) => doc.type));
  const missing = required.filter((t) => !has.has(t)).map((t) => DOCUMENTS[t].label);
  return missing.length ? ` · missing ${missing.join(", ")}` : "";
}

/**
 * Why an application can't be approved yet, in the API's own terms (it refuses
 * the same things): details not filled in, documents missing or expired.
 */
function approvalBlocker(
  details: [label: string, value: string | null | undefined][],
  docs: OnboardingDocument[] = [],
  required: DocumentType[],
  expired: string[] = [],
  submitted = true,
) {
  const today = new Date().toISOString().slice(0, 10);
  const has = new Set(docs.map((doc) => doc.type));
  const missing = [
    ...details.filter(([, v]) => !v).map(([label]) => label),
    ...required.filter((t) => !has.has(t)).map((t) => DOCUMENTS[t].label),
  ];
  const lapsed = [...expired, ...docs.filter((doc) => doc.expiresAt && doc.expiresAt.slice(0, 10) <= today).map((doc) => `${DOCUMENTS[doc.type as DocumentType]?.label ?? "document"} expired`)];
  const problems = [...(missing.length ? [`missing ${missing.join(", ")}`] : []), ...lapsed, ...(submitted ? [] : ["the application hasn't been submitted yet"])];
  return problems.length ? `Can't approve yet: ${problems.join("; ")}` : undefined;
}

export const driverBlocker = (d: AdminDriver) => approvalBlocker(
  [["date of birth", d.dateOfBirth], ["license number", d.licenseNumber], ["license state", d.licenseState], ["license expiry", d.licenseExpiresAt]],
  d.documents, ROLE_DOCS.driver,
  d.licenseExpiresAt && d.licenseExpiresAt.slice(0, 10) <= new Date().toISOString().slice(0, 10) ? ["license expired"] : [],
  d.submittedAt !== null,
);

export const fleetBlocker = (p: AdminProvider) => p.isPlatform ? undefined : approvalBlocker(
  [["legal name", p.legalName], ["EIN", p.ein], ["street address", p.addressLine], ["city", p.city], ["state", p.state], ["ZIP code", p.postalCode],
    ...(p.tcpPermitRequired ? [["TCP permit number", p.tcpPermitNumber] as [string, string | null | undefined]] : [])],
  p.documents, fleetDocs(p), [],
  p.submittedAt !== null,
);

// ── Rows shared by the first load and "Show more" ──

export const PAYOUT_STATUS: Record<Payouts["items"][number]["status"], string> = {
  PENDING: "Waiting for Stripe", IN_TRANSIT: "On its way", PAID: "Paid", FAILED: "Retrying", CANCELLED: "Cancelled",
};
/** The API's reason for a payout that waits while the rider disputes the charge. */
const ON_HOLD = /^On hold/;

/** The booking form filled in with a past ride, or with its way back. */
/** The booking form filled in from a past ride: the same trip, or (`back`) the way back. */
export function againHref(b: Booking, back: boolean) {
  const [from, to] = back
    ? [{ address: b.dropoffAddress, lat: b.dropoffLat, lng: b.dropoffLng }, { address: b.pickupAddress, lat: b.pickupLat, lng: b.pickupLng }]
    : [{ address: b.pickupAddress, lat: b.pickupLat, lng: b.pickupLng }, { address: b.dropoffAddress, lat: b.dropoffLat, lng: b.dropoffLng }];
  const hourly = b.tripType === "HOURLY";
  return `/book?${draftToParams({
    pickup: from.address, pickupLat: from.lat, pickupLng: from.lng,
    ...(hourly ? {} : { destination: to.address, destinationLat: to.lat, destinationLng: to.lng }),
    passengers: b.passengers, bags: b.luggage ?? 0, categoryId: b.category.id,
    tripType: hourly ? "hourly" : "scheduled",
    // An older there-and-back ride books again as a ride with a ride back.
    ret: b.tripType === "ROUND_TRIP" && !back ? { pickup: "", destination: "", date: "", time: "" } : undefined,
    hours: hourly ? (b.hours ?? undefined) : undefined,
    // The same child seats; a return trip carries the same children.
    infantSeats: b.infantSeats ?? 0, toddlerSeats: b.toddlerSeats ?? 0, boosterSeats: b.boosterSeats ?? 0,
  }).toString()}`;
}

/** A finished or cancelled ride: book it again, book the way back, or download its receipt. */
function riderButtons(b: Booking): RowButton[] {
  const done = DONE.includes(b.status);
  if (!done && b.status !== "CANCELLED") return [];
  return [
    { label: "Book again", href: againHref(b, false), icon: "repeat" },
    ...(b.tripType === "ONE_WAY" ? [{ label: "Return trip", href: againHref(b, true), icon: "return" as const }] : []),
    ...(done ? [{ label: "Receipt (PDF)", href: `/rides/${b.id}/receipt`, icon: "download" as const }] : []),
  ];
}

/** "In 40 minutes", "In 5 hours", "Tomorrow", "In 3 days". */
export function soonLabel(iso: string, now = Date.now()) {
  const mins = Math.round((Date.parse(iso) - now) / 60_000);
  if (mins < 1) return "Now";
  if (mins < 60) return `In ${mins} ${mins === 1 ? "minute" : "minutes"}`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `In ${hours} ${hours === 1 ? "hour" : "hours"}`;
  const days = Math.round(hours / 24);
  return days === 1 ? "Tomorrow" : `In ${days} days`;
}

/** The rider's next ride, shown large on My rides. */
export function nextRideSpot(b: Booking, photos?: ClassPhotos): Spotlight {
  const hourly = b.tripType === "HOURLY";
  return {
    heading: "Your next ride",
    title: route(b),
    when: pickupWhen(b.scheduledAt, b.pickupLat, b.pickupLng),
    soon: soonLabel(b.scheduledAt),
    status: BOOKING_STATUS[b.status],
    image: bookingImage(b, photos),
    imageNote: coverOf(b.vehicle) ? undefined : `${b.category.name} class photo`,
    details: [
      ["Pickup", b.pickupAddress],
      [hourly ? "Booked for" : "Drop-off", hourly ? `${b.hours ?? "?"} hours, by the hour` : b.dropoffAddress],
      ["Driver", b.driver ? b.driver.user.name : "We'll email you when a driver accepts"],
      ["Car", b.vehicle ? `${b.vehicle.color} ${b.vehicle.make} ${b.vehicle.model}, ${b.vehicle.licensePlate}` : b.category.name],
    ],
    href: `/rides/${b.id}`,
    cta: "Open ride",
  };
}

/** A rider's ride: opens the ride page (track, cancel, receipt). */
export const customerRideRow = (b: Booking, photos?: ClassPhotos): DashboardRow => ({
  id: b.id,
  image: bookingImage(b, photos),
  buttons: riderButtons(b),
  title: route(b),
  meta: `${pickupWhen(b.scheduledAt, b.pickupLat, b.pickupLng)} · ${b.category.name} · ${b.reference}`,
  value: money(fareOf(b)),
  status: BOOKING_STATUS[b.status],
  href: `/rides/${b.id}`,
});

/** A driver's finished or cancelled ride: opens its ride page. */
/**
 * What the driver gets for a ride, not what the rider paid: the pay recorded,
 * else the estimate from the fleet's pay rule. Older API: the fare.
 */
export function driverPay(b: Booking) {
  if (b.estimatedPayCents === undefined) return money(fareOf(b));
  if (b.paidCents != null) return money(b.paidCents);
  if (!LIVE.includes(b.status) && !DONE.includes(b.status)) return "No pay";
  return b.estimatedPayCents === null ? "Pay not set" : `${money(b.estimatedPayCents)} est.`;
}

export const driverPastRow = (b: Booking, _tz: string, photos?: ClassPhotos): DashboardRow => ({
  id: b.id,
  image: bookingImage(b, photos),
  title: route(b),
  meta: `${pickupWhen(b.scheduledAt, b.pickupLat, b.pickupLng)} · ${b.reference}${b.provider ? ` · ${b.provider.displayName}` : ""}${b.tip ? ` · ${money(b.tip.amountCents)} tip` : ""}`,
  value: driverPay(b),
  status: BOOKING_STATUS[b.status],
  href: rideHref("driver", b.id),
});

/** A ride by one of the fleet's drivers: opens its ride page. */
export const fleetBookingRow = (b: Booking, _tz: string, photos?: ClassPhotos): DashboardRow => ({
  id: b.id,
  image: bookingImage(b, photos),
  title: route(b),
  meta: `${pickupWhen(b.scheduledAt, b.pickupLat, b.pickupLng)} · ${b.reference} · ${b.driver?.user.name ?? "No driver"} · ${b.vehicle ? b.vehicle.licensePlate : b.category.name}`,
  value: money(fareOf(b)),
  status: BOOKING_STATUS[b.status],
  href: rideHref("provider", b.id),
});

/** A payout in a fleet's, driver's or the admin's list. */
export function payoutRow(i: Payouts["items"][number] & Partial<Pick<PayoutItem, "payeeName" | "payeeType">>, role: PayoutRole | "admin"): DashboardRow {
  const ride = i.reference ? `ride ${i.reference}` : "a ride";
  const title = role === "admin"
    ? `${i.payeeName ?? "Payee"} (${i.payeeType === "DRIVER" ? "driver" : "fleet"}): ${i.kind === "tip" ? "tip" : "pay"} for ${ride}`
    : i.kind === "tip" ? `Tip for ${ride}` : i.driverName ? `${i.driverName}'s pay for ${ride}` : role === "provider" ? `Your share of ${ride}` : `Pay for ${ride}`;
  const held = (i.status === "PENDING" || i.status === "FAILED") && !!i.failureReason && ON_HOLD.test(i.failureReason);
  const takenBack = i.reversedCents ? ` · ${money(i.reversedCents)} taken back after a chargeback` : "";
  return {
    id: i.id,
    title: title[0].toUpperCase() + title.slice(1),
    meta: held ? "The rider disputed this charge with their bank. It goes out once the dispute is over."
      : i.status === "CANCELLED" ? "Not paid: the rider won a chargeback on this ride."
      : i.status === "PAID" && i.paidAt ? `Sent ${day(i.paidAt)}${takenBack}` : i.status === "FAILED" ? `Stripe couldn't send it yet${i.failureReason ? ` (${i.failureReason})` : ""}. We'll try again.` : i.driverName ? `Waiting for ${i.driverName} to connect Stripe` : `Completed ${day(i.createdAt)}`,
    value: money(i.amountCents),
    status: held ? "On hold" : PAYOUT_STATUS[i.status],
  };
}

export const PAYOUT_FILTERS: ListFilter[] = [
  { key: "status", label: "Status", options: [{ value: "", label: "Any status" }, { value: "PAID", label: "Paid" }, { value: "PENDING", label: "Waiting" }, { value: "FAILED", label: "Retrying" }] },
  { key: "kind", label: "Kind", options: [{ value: "", label: "Pay and tips" }, { value: "ride", label: "Ride pay" }, { value: "tip", label: "Tips" }] },
];

const ENTITY: Record<string, string> = {
  DriverProfile: "Driver", Provider: "Fleet", Vehicle: "Vehicle", User: "Account", Booking: "Ride", VehicleCategory: "Vehicle class", SiteContent: "Site content", PlatformSettings: "Settings",
};
/** "driver.approved" → "Driver approved"; "category.price_updated" → "Category price updated". */
export const auditLabel = (action: string) => {
  const words = action.replace(/[._-]+/g, " ").trim();
  return words ? words[0].toUpperCase() + words.slice(1) : action;
};

export const auditRow = (a: AuditEntry, tz: string): DashboardRow => ({
  id: a.id,
  title: auditLabel(a.action),
  meta: `${a.actor ? `${a.actor.name} (${a.actor.email})` : "System"} · ${when(a.createdAt, tz)} · ${ENTITY[a.entityType] ?? a.entityType} ${a.entityId}`,
});

export const AUDIT_FILTERS: ListFilter[] = [{
  key: "action", label: "Type",
  options: [
    { value: "", label: "Everything" }, { value: "driver.", label: "Drivers" }, { value: "provider.", label: "Fleets" }, { value: "vehicle.", label: "Vehicles" },
    { value: "user.", label: "Accounts" }, { value: "category.", label: "Vehicle classes" }, { value: "booking.", label: "Rides" },
    { value: "document.", label: "Document views" },
  ],
}];

/** What the admin's people and vehicle rows need besides the record: class photos and the fleets' cars. */
export type AdminRowContext = { tz: string; photos: Map<string, { src: string; alt: string }>; vehicles: Vehicle[] };

/** The admin's row builders for drivers, fleets and vehicles (lists and the verification queue). Each row opens the record's page. */
export function adminRows({ photos, vehicles }: AdminRowContext) {
  const fleetCars = (providerId: string) => vehicles.filter((v) => v.providerId === providerId);
  /** A car's cover photo, or its class photo when the fleet hasn't added one. */
  const carPic = (car: { categoryId?: string; photos?: { url: string }[] }) => coverOf(car) ?? (car.categoryId ? photos.get(car.categoryId)?.src : undefined);
  const present = (list: (string | undefined)[]) => list.filter((u): u is string => !!u);
  /** Row photo: the selfie, else a car they drive (its own photo first, then its class photo). */
  const driverThumb = (d: AdminDriver) => {
    const cars = (d.assignments ?? []).map((a) => a.vehicle);
    return selfieOf(d.documents) ?? present(cars.map((c) => coverOf(c)))[0] ?? present(cars.map(carPic))[0];
  };
  /** Row photo: the first car with its own photo, else the first car's class photo. */
  const fleetThumb = (cars: Vehicle[]) => present(cars.map((c) => coverOf(c)))[0] ?? present(cars.map(carPic))[0];
  const decide = (entity: "drivers" | "providers" | "vehicles", id: string, blocked?: string) => decisionActions(entity, id, blocked);

  return {
    driver: (d: AdminDriver): DashboardRow => ({
      id: d.id, title: d.user.name, meta: `${d.user.email}${d.user.status === "SUSPENDED" ? " · account suspended" : ""}`, status: VERIFICATION[d.verificationStatus],
      image: driverThumb(d), imageShape: "round", href: adminHref.driver(d.id),
    }),
    fleet: (p: AdminProvider): DashboardRow => ({
      id: p.id, title: p.displayName, meta: `${p.isPlatform ? "Platform fleet · " : ""}${plural(p._count.vehicles, "vehicle")} · ${plural(p._count.drivers, "driver")}`, status: VERIFICATION[p.verificationStatus],
      image: fleetThumb(fleetCars(p.id)), href: adminHref.fleet(p.id),
    }),
    vehicle: (v: Vehicle): DashboardRow => ({
      id: v.id, title: `${v.year} ${v.make} ${v.model} · ${v.licensePlate}`, meta: `${ownerOf(v)} · ${v.category?.name ?? v.categoryId} · insurance to ${day(v.insuranceExpiresAt)}`, status: VEHICLE_STATUS[v.status],
      image: carPic(v), href: adminHref.vehicle(v.id),
    }),
    pendingDriver: (d: AdminDriver): DashboardRow => ({
      id: d.id, title: d.user.name,
      meta: `${d.user.email} · ${docCount(d.documents, ROLE_DOCS.driver)}${missingDocsNote(d.documents, ROLE_DOCS.driver)}`,
      // Still filling in the application: nothing to decide yet.
      status: d.submittedAt === null ? "Not submitted" : "Review", actions: d.submittedAt === null ? undefined : decide("drivers", d.id, driverBlocker(d)), image: driverThumb(d), imageShape: "round", href: adminHref.driver(d.id),
    }),
    pendingFleet: (p: AdminProvider): DashboardRow => ({
      id: p.id, title: p.displayName,
      meta: `${p.legalName ?? "No legal name"} · ${docCount(p.documents, fleetDocs(p))}${missingDocsNote(p.documents, fleetDocs(p))}`,
      status: p.submittedAt === null ? "Not submitted" : "Review", actions: p.submittedAt === null ? undefined : decide("providers", p.id, fleetBlocker(p)), image: fleetThumb(fleetCars(p.id)), href: adminHref.fleet(p.id),
    }),
    pendingVehicle: (v: Vehicle): DashboardRow => ({
      id: v.id, image: carPic(v), title: `${v.year} ${v.make} ${v.model}`,
      meta: `${ownerOf(v)} · ${v.licensePlate} · ${plural(v.photos?.length ?? 0, "photo")}`,
      status: "Review", actions: decide("vehicles", v.id), href: adminHref.vehicle(v.id),
    }),
  };
}

/** Who a vehicle belongs to: its fleet, or the owner-operator who drives it. */
const ownerOf = (v: Vehicle) => (v.provider?.soloDriverId ? `Owner-operator ${v.provider.displayName}` : v.provider?.displayName ?? "");

/** A problem report in the admin's Safety list, with the buttons for where it stands. */
export function safetyRow(r: AdminSafetyReport, tz: string): DashboardRow {
  const open = r.status !== "RESOLVED";
  const resolve: RowAction = { label: "Resolve", tone: "primary", ask: "What did you find or do? The reporter is emailed this.", op: { kind: "safety.status", id: r.id, status: "RESOLVED" } };
  return {
    id: r.id,
    title: `${r.urgent ? "Urgent: " : ""}${r.categoryLabel}${r.booking ? ` · ${r.booking.reference}` : ""}`,
    meta: `${r.description.length > 220 ? `${r.description.slice(0, 217)}...` : r.description} · From ${r.reporter.name}, the ${r.reporter.as} · ${when(r.createdAt, tz)}${r.resolutionNote ? ` · Note: ${r.resolutionNote}` : ""}`,
    status: SAFETY_STATUS[r.status],
    urgent: open && r.urgent,
    href: r.booking ? rideHref("admin", r.booking.id) : undefined,
    links: r.reporter.email ? [{ label: `Email ${r.reporter.name}`, href: `mailto:${r.reporter.email}?subject=${encodeURIComponent(`Your report${r.booking ? ` about ride ${r.booking.reference}` : ""}`)}` }] : undefined,
    actions: r.status === "OPEN"
      ? [{ label: "Looking into it", op: { kind: "safety.status", id: r.id, status: "INVESTIGATING" } }, resolve]
      : r.status === "INVESTIGATING" ? [resolve]
        : [{ label: "Reopen", op: { kind: "safety.status", id: r.id, status: "OPEN" } }],
  };
}

/** Approve and Reject. `blocked`: why Approve is greyed out (the API would refuse it anyway). */
export const decisionActions = (entity: "drivers" | "providers" | "vehicles", id: string, blocked?: string): RowAction[] => [
  { label: "Approve", tone: "primary", disabled: blocked, op: { kind: "verify", entity, id, decision: "APPROVED" } },
  { label: "Reject", tone: "danger", ask: "Reason for rejecting", op: { kind: "verify", entity, id, decision: "REJECTED" } },
];

/** Suspend, or reinstate a suspended driver, fleet or vehicle. */
export const suspendOrRestore = (entity: "drivers" | "providers" | "vehicles", id: string, suspended: boolean): RowAction[] =>
  suspended
    ? [{ label: "Reinstate", op: { kind: "verify", entity, id, decision: "APPROVED" } }]
    : [{ label: "Suspend", tone: "danger", ask: "Reason for suspending", op: { kind: "verify", entity, id, decision: "SUSPENDED" } }];

/** Suspend a person's account (signs them out everywhere), or restore it. */
export const accountAction = (userId: string, suspended: boolean): RowAction =>
  suspended
    ? { label: "Restore account", ask: "Reason for restoring", op: { kind: "user.status", id: userId, status: "ACTIVE" } }
    : { label: "Suspend account", tone: "danger", ask: "Reason for suspending the account", op: { kind: "user.status", id: userId, status: "SUSPENDED" } };

/** "3 of 4 documents". */
const docCount = (docs: OnboardingDocument[] = [], required: DocumentType[]) => {
  const has = new Set(docs.map((d) => d.type));
  return `${required.filter((t) => has.has(t)).length} of ${required.length} documents`;
};

/** A rider in the admin's list: opens their page. */
export const customerRow = (c: AdminCustomer): DashboardRow => ({
  id: c.id, title: c.name,
  meta: `${c.email}${c.phone ? ` · ${c.phone}` : ""} · ${plural(c._count.customerBookings, "ride")}`,
  status: c.status === "SUSPENDED" ? "Suspended" : undefined,
  href: adminHref.rider(c.id),
});

/** Rides starting this soon with no driver are urgent (as the API counts them). */
const URGENT_MS = 2 * 60 * 60_000;
/** A ride starting soon (or just late) that still has no driver. */
export const isUrgent = (b: Booking, now = Date.now()) => {
  const t = Date.parse(b.scheduledAt);
  return !b.driver && (b.status === "SEARCHING" || b.status === "AWAITING_PROVIDER") && t >= now - 30 * 60_000 && t <= now + URGENT_MS;
};

/** A ride in a list on an admin page (a driver's, fleet's, car's or rider's rides). */
export const adminRideRow = (b: Booking, _tz: string, photos?: ClassPhotos): DashboardRow => ({
  id: b.id,
  image: bookingImage(b, photos),
  title: `${b.reference} · ${route(b)}`,
  meta: `${pickupWhen(b.scheduledAt, b.pickupLat, b.pickupLng)} · ${b.customer?.name ?? "Rider"} · ${b.driver?.user.name ?? "No driver"}`,
  value: money(fareOf(b)),
  status: BOOKING_STATUS[b.status],
  urgent: isUrgent(b),
  href: rideHref("admin", b.id),
});

/** A booking card in the admin's grid: opens its ride page. */
export const adminBookingItem = (b: Booking, _tz: string, photos: ClassPhotos): WorkItem => ({
  id: b.id,
  photo: carPhoto(b.vehicle, photos.get(b.category.id)),
  title: b.reference,
  subtitle: `${route(b)} · ${pickupWhen(b.scheduledAt, b.pickupLat, b.pickupLng)}`,
  vehicle: art(b.category.id),
  tint: paint(b.vehicle?.color, b.category.id),
  price: fareOf(b) / 100,
  unit: "fare",
  distance: fareOf(b),
  meta: b.driver ? `${b.driver.user.name} · ${b.provider?.displayName ?? ""}` : "No driver yet",
  status: BOOKING_STATUS[b.status],
  facets: { Status: BOOKING_STATUS[b.status], Class: b.category.name },
  href: rideHref("admin", b.id),
  cta: "View booking",
  line: {
    when: pickupWhen(b.scheduledAt, b.pickupLat, b.pickupLng),
    route: route(b),
    rider: b.customer?.name ?? "",
    driver: b.driver ? `${b.driver.user.name}${b.provider ? ` · ${b.provider.displayName}` : ""}` : "",
    fare: money(fareOf(b)),
    urgent: isUrgent(b),
    stage: stageOf(b.status),
    driverNote: NO_DRIVER[stageOf(b.status)],
    tags: [
      ...(b.tripType === "HOURLY" ? ["By the hour"] : b.tripType === "ROUND_TRIP" ? ["Round trip"] : []),
      ...(b.timing === "IMMEDIATE" ? ["Ride now"] : []),
    ],
    assignable: !b.driver && (b.status === "SEARCHING" || b.status === "AWAITING_PROVIDER"),
  },
});

/** Where a ride is in its life, from its status. */
export function stageOf(status: BookingStatus): RideStage {
  switch (status) {
    case "PENDING": return "unpaid";
    case "SEARCHING": case "AWAITING_PROVIDER": return "waiting";
    case "DRIVER_ASSIGNED": case "CONFIRMED": return "upcoming";
    case "DRIVER_EN_ROUTE": case "DRIVER_ARRIVED": case "IN_PROGRESS": return "live";
    case "COMPLETED": case "PAYMENT_PENDING": case "PAID": return "done";
    case "DISPUTED": return "disputed";
    default: return "cancelled";
  }
}

/** The Driver column for a ride with no driver: a cancelled ride wasn't "waiting" for one. */
const NO_DRIVER: Record<RideStage, string> = {
  unpaid: "After payment", waiting: "No driver yet", upcoming: "—", live: "—", done: "—", cancelled: "Not taken", disputed: "—",
};

/** What an admin can do to a ride: cancel it and refund the rider, until it starts. */
export const adminRideActions = (b: Booking): RowAction[] =>
  (CANCELLABLE as readonly string[]).includes(b.status)
    ? [{ label: "Cancel and refund", tone: "danger", ask: "Reason for the rider, e.g. no driver available", op: { kind: "booking.cancel", id: b.id } }]
    : [];

/** Rides an admin can still cancel: until the ride starts. */
const CANCELLABLE = ["PENDING", "SEARCHING", "AWAITING_PROVIDER", "DRIVER_ASSIGNED", "CONFIRMED", "DRIVER_EN_ROUTE", "DRIVER_ARRIVED"] as const;

/** Status choices for ride lists ("" = any). */
export const rideStatusFilter = (statuses: BookingStatus[], label = "Status"): ListFilter => ({
  key: "status", label,
  options: [{ value: "", label: "Any status" }, ...statuses.map((s) => ({ value: s, label: BOOKING_STATUS[s] }))],
});

/** Upcoming, completed or cancelled: the API's `state` filter for ride lists. */
export const STATE_FILTER: ListFilter = {
  key: "state", label: "Status",
  options: [{ value: "", label: "Any status" }, { value: "upcoming", label: "Upcoming" }, { value: "done", label: "Completed" }, { value: "cancelled", label: "Cancelled" }],
};
export const PAST_STATE_FILTER: ListFilter = { ...STATE_FILTER, options: STATE_FILTER.options.filter((o) => o.value !== "upcoming") };

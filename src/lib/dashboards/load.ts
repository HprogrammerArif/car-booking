import "server-only";
import { api } from "@/lib/api/server";
import type {
  AdminDriver, AdminProvider, Assignment, AuditEntry, Booking, BookingStatus, Category, Compensation, DriverInvitation, DriverProfile,
  Invitation, Job, OnboardingDocument, Page, Provider, Payouts, PayoutSummary, PayoutTotals, ProviderDriver, Vehicle,
} from "@/lib/api/types";
import type { Role, SessionUser } from "@/lib/auth/roles";
import { DOCUMENTS, type DocumentType } from "@/lib/onboarding/files";
import { BOOKING_STATUS, day, money, shortPlace, VEHICLE_STATUS, VERIFICATION, when } from "@/lib/format";
import { paymentTotals } from "@/lib/payments";
import { viewerTimeZone } from "@/lib/time-zone";
import type { VehicleCategory, VehicleCategoryId } from "@/types";
import { PAPERS_WARN_DAYS, papersDue } from "./papers";
import { TRUST_FACTS } from "@/lib/mock/content";
import { absoluteMediaUrl, getFleet, toVehicleCategory } from "@/lib/catalog";
import { revenueChart, revenueStat, type Revenue } from "./revenue";
import type { DashboardConfig, DashboardRow, PanelData, PapersVehicle, PayoutRole, RowAction, RowDetails, StripeConnectState, WorkDetails, WorkItem, PaymentSettings } from "./types";

// ── Shared helpers ──

const ART: VehicleCategoryId[] = ["economy", "comfort", "premium", "suv", "luxury", "van"];
const art = (categoryId: string): VehicleCategoryId => (ART.includes(categoryId as VehicleCategoryId) ? (categoryId as VehicleCategoryId) : "comfort");

const PAINT = { pearl: "#e9e9e4", graphite: "#34373c", silver: "#a9adb2", onyx: "#1e2024", forest: "#2f5d46", ember: "#a23b2d", ocean: "#2f5f8f" };
const CLASS_PAINT: Record<VehicleCategoryId, string> = { economy: PAINT.ocean, comfort: PAINT.silver, premium: PAINT.onyx, suv: PAINT.forest, luxury: PAINT.graphite, van: PAINT.pearl };

/** A paint colour for the vehicle illustration, from the vehicle's colour name. */
function paint(color?: string, categoryId = "comfort") {
  const c = (color ?? "").toLowerCase();
  if (/black/.test(c)) return PAINT.onyx;
  if (/white|pearl|ivory/.test(c)) return PAINT.pearl;
  if (/silver|gr[ae]y/.test(c)) return PAINT.silver;
  if (/blue|navy/.test(c)) return PAINT.ocean;
  if (/red|maroon|burgundy/.test(c)) return PAINT.ember;
  if (/green/.test(c)) return PAINT.forest;
  return color ? PAINT.graphite : CLASS_PAINT[art(categoryId)];
}

const route = (b: { pickupAddress: string; dropoffAddress: string }) => `${shortPlace(b.pickupAddress)} to ${shortPlace(b.dropoffAddress)}`;
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const fareOf = (b: Booking) => b.finalFareCents ?? b.quotedFareCents;

/** Statuses where a ride is still to come or under way. */
const LIVE: BookingStatus[] = ["PENDING", "SEARCHING", "AWAITING_PROVIDER", "DRIVER_ASSIGNED", "CONFIRMED", "DRIVER_EN_ROUTE", "DRIVER_ARRIVED", "IN_PROGRESS"];
const DONE: BookingStatus[] = ["COMPLETED", "PAYMENT_PENDING", "PAID"];

/** Totals per month for the last six months, oldest first. */
function monthly(rows: { at: string; value: number }[], tz: string) {
  const label = (d: Date) => d.toLocaleDateString("en-US", { month: "short", timeZone: tz });
  const now = new Date();
  const months = Array.from({ length: 6 }, (_, i) => label(new Date(now.getFullYear(), now.getMonth() - 5 + i, 15)));
  const totals = new Map(months.map((m) => [m, 0]));
  const cutoff = new Date(now.getFullYear(), now.getMonth() - 5, 1).getTime();
  for (const r of rows) if (new Date(r.at).getTime() >= cutoff) totals.set(label(new Date(r.at)), (totals.get(label(new Date(r.at))) ?? 0) + r.value);
  return months.map((m) => ({ label: m, value: Math.round((totals.get(m) ?? 0) * 100) / 100 }));
}

/** Each class's photo (uploaded by an admin, or the built-in one), by class id. */
const classPhotos = (classes: VehicleCategory[]) =>
  new Map(classes.filter((c) => c.image).map((c) => [c.id, { src: c.image, alt: c.imageAlt || `${c.name} vehicle` }]));

/** A car's cover photo (the first the fleet uploaded), as a URL the browser can load. */
const coverOf = (car: { photos?: { url: string }[] } | null | undefined) => absoluteMediaUrl(car?.photos?.[0]?.url) ?? undefined;
/** The car's own cover photo, else its class photo. */
const carPhoto = (car: { photos?: { url: string }[]; make: string; model: string } | null | undefined, classPhoto: WorkItem["photo"]): WorkItem["photo"] => {
  const cover = coverOf(car);
  return cover && car ? { src: cover, alt: `${car.make} ${car.model}` } : classPhoto;
};

// ── Customer ──

async function customer(tz: string): Promise<DashboardConfig> {
  const [categories, bookings] = await Promise.all([
    api<Category[]>("/vehicle-categories", { auth: false }),
    api<Page<Booking>>("/bookings", { query: { limit: 100 } }),
  ]);
  const photos = classPhotos(categories.map(toVehicleCategory));
  const items: WorkItem[] = categories.map((c, i) => ({
    id: c.id,
    photo: photos.get(c.id),
    title: c.name,
    subtitle: c.examples || c.description,
    vehicle: art(c.id),
    tint: CLASS_PAINT[art(c.id)],
    price: c.minimumFareCents / 100,
    unit: "minimum",
    distance: i,
    meta: `${plural(c.passengers, "seat")} · ${plural(c.luggage, "bag")}`,
    facets: { Class: c.name, Seats: `${c.passengers} seats`, Luggage: c.luggage >= 5 ? "Large" : c.luggage >= 3 ? "Medium" : "Small" },
    href: `/book?categoryId=${c.id}`,
  }));

  const rideRow = (b: Booking): DashboardRow => ({
    id: b.id,
    title: route(b),
    meta: `${when(b.scheduledAt, tz)} · ${b.category.name} · ${b.reference}`,
    value: money(fareOf(b)),
    status: BOOKING_STATUS[b.status],
    href: `/rides/${b.id}`,
  });
  const upcoming = bookings.items.filter((b) => LIVE.includes(b.status)).sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt));
  const past = bookings.items.filter((b) => !LIVE.includes(b.status));
  const completed = past.filter((b) => DONE.includes(b.status));
  const spent = completed.reduce((n, b) => n + fareOf(b), 0);

  return {
    nav: [
      { id: "vehicles", label: "Vehicles", icon: "car" },
      { id: "rides", label: "My rides", icon: "calendar" },
      { id: "receipts", label: "Receipts", icon: "receipt" },
    ],
    workspace: {
      noun: "vehicle classes", priceLabel: "Minimum fare", items, favourites: true, closestLabel: "Recommended",
      filters: [{ key: "Class", label: "Vehicle class", kind: "checks" }, { key: "Seats", label: "Seats", kind: "pills" }, { key: "Luggage", label: "Luggage", kind: "pills" }],
      empty: { title: "No vehicle classes yet", text: "Check back soon." },
    },
    panels: {
      rides: {
        title: "My rides", text: "Your upcoming and past trips. Open a ride to track it or cancel it.",
        stats: [{ k: String(upcoming.length), v: "upcoming rides" }, { k: String(completed.length), v: "completed rides" }, { k: String(past.length - completed.length), v: "cancelled" }],
        sections: [
          { title: "Upcoming", rows: upcoming.map(rideRow), empty: "No upcoming rides. Book one from the Vehicles tab." },
          { title: "Past rides", rows: past.map(rideRow), empty: "Your finished rides will show here." },
        ],
      },
      receipts: {
        title: "Receipts", text: "Every completed ride and its fare. Open a ride for its receipt.",
        stats: [{ k: String(completed.length), v: "completed rides" }, { k: completed.length ? money(Math.round(spent / completed.length)) : "$0", v: "average fare" }, { k: money(spent), v: "total fares" }],
        chart: completed.length ? { title: "Monthly ride fares", caption: "Last 6 months", prefix: "$", bars: monthly(completed.map((b) => ({ at: b.completedAt ?? b.scheduledAt, value: fareOf(b) / 100 })), tz) } : undefined,
        sections: [{ title: "Completed rides", rows: completed.map(rideRow), empty: "No completed rides yet." }],
      },
    },
  };
}

// ── Driver ──

/** Drivers can set off this long before a scheduled pickup, and no earlier (the API checks too). */
const SET_OFF_WINDOW_HOURS = 2;

const NEXT_STEP: Partial<Record<BookingStatus, { label: string; status: "DRIVER_EN_ROUTE" | "DRIVER_ARRIVED" | "IN_PROGRESS" | "COMPLETED" }>> = {
  DRIVER_ASSIGNED: { label: "On my way", status: "DRIVER_EN_ROUTE" },
  CONFIRMED: { label: "On my way", status: "DRIVER_EN_ROUTE" },
  DRIVER_EN_ROUTE: { label: "I've arrived", status: "DRIVER_ARRIVED" },
  DRIVER_ARRIVED: { label: "Start ride", status: "IN_PROGRESS" },
  IN_PROGRESS: { label: "Complete ride", status: "COMPLETED" },
};

function driverNotice(profile: DriverProfile) {
  if (profile.verificationStatus === "PENDING") {
    const missing = !profile.licenseNumber || !profile.licenseExpiresAt || !profile.dateOfBirth;
    return missing ? "Your application is missing license details. Add them in Profile so we can review it." : "Your application is in review. You can accept jobs once you're approved and a fleet assigns you a vehicle.";
  }
  if (profile.verificationStatus === "REJECTED") return `Your application wasn't approved${profile.verificationNote ? `: ${profile.verificationNote}` : "."} Update your license details to have it reviewed again.`;
  if (profile.verificationStatus === "SUSPENDED") return `Your driver profile is suspended${profile.verificationNote ? `: ${profile.verificationNote}` : "."} Contact support.`;
  if (profile.providers.length === 0) return "You're approved. Join a fleet with an invitation code to get a vehicle.";
  if (!profile.canAcceptJobs) return "You're approved, but none of your assigned vehicles can take rides right now (not approved, or papers expired). Ask your fleet.";
  return undefined;
}

async function driver(tz: string): Promise<DashboardConfig> {
  const [board, active, past, profile, invitations, classes] = await Promise.all([
    api<{ canAcceptJobs: boolean; jobs: Job[]; blockers?: string[]; classes?: { id: string; name: string; seats: number }[] }>("/jobs"),
    api<Page<Booking>>("/jobs/mine", { query: { scope: "active", limit: 100 } }),
    api<Page<Booking>>("/jobs/mine", { query: { scope: "past", limit: 100 } }),
    api<DriverProfile>("/drivers/me"),
    api<DriverInvitation[]>("/drivers/me/invitations"),
    getFleet(),
  ]);
  const photos = classPhotos(classes);
  const payouts = await api<Payouts>("/drivers/me/payouts").catch(() => null);
  // The API names exactly what stops this driver seeing jobs; fall back to the profile check.
  const blockers = board.blockers ?? [];
  const notice = blockers.length ? `You can't see jobs yet. ${blockers.join(" ")}` : driverNotice(profile);
  const classNames = (board.classes ?? []).map((c) => c.name);
  const classList = classNames.length > 1 ? `${classNames.slice(0, -1).join(", ")} and ${classNames.at(-1)}` : classNames[0];

  const items: WorkItem[] = board.jobs.map((j) => ({
    id: j.id,
    title: route(j),
    subtitle: j.timing === "IMMEDIATE" ? "Now" : when(j.scheduledAt, tz),
    vehicle: art(j.categoryId),
    photo: photos.get(j.categoryId),
    tint: CLASS_PAINT[art(j.categoryId)],
    price: (j.estimatedPayCents ?? 0) / 100,
    unit: j.estimatedPayCents === null ? "pay not set" : "est. pay",
    distance: j.distanceKm,
    meta: `${j.distanceKm} km${j.tripType === "ROUND_TRIP" ? " each way" : ""} · ${plural(j.passengers, "rider")}${j.estimatedPayCents === null ? "" : j.paidOnline === false ? " · Pay from your fleet" : " · Pay to your Stripe"}`,
    status: "New",
    facets: { "Ride type": j.timing === "IMMEDIATE" ? "Now" : j.tripType === "ROUND_TRIP" ? "Round trip" : "Scheduled", Class: j.category.name, Company: j.provider.name },
    action: { label: "Accept", done: "Accepted", op: { kind: "job.accept", id: j.id } },
  }));

  const activeRow = (b: Booking): DashboardRow => {
    const next = NEXT_STEP[b.status];
    const actions: RowAction[] = [];
    if (next) {
      const opensAt = new Date(new Date(b.scheduledAt).getTime() - SET_OFF_WINDOW_HOURS * 3_600_000);
      const early = next.status === "DRIVER_EN_ROUTE" && opensAt.getTime() > Date.now();
      actions.push({
        label: next.label, tone: "primary", op: { kind: "job.status", id: b.id, status: next.status },
        disabled: early ? `You can set off from ${when(opensAt.toISOString(), tz)}` : undefined,
      });
    }
    if (b.status === "DRIVER_ASSIGNED" || b.status === "CONFIRMED") actions.push({ label: "Release", tone: "danger", op: { kind: "job.release", id: b.id } });
    return {
      id: b.id,
      image: coverOf(b.vehicle),
      title: route(b),
      meta: `${when(b.scheduledAt, tz)} · ${b.vehicle ? `${b.vehicle.make} ${b.vehicle.model} ${b.vehicle.licensePlate}` : b.category.name} · ${plural(b.passengers, "rider")}${b.notes ? ` · Note: ${b.notes}` : ""}`,
      value: money(fareOf(b)),
      status: BOOKING_STATUS[b.status],
      actions,
    };
  };
  const pastRow = (b: Booking): DashboardRow => ({ id: b.id, title: route(b), meta: `${when(b.scheduledAt, tz)} · ${b.reference}${b.tip ? ` · ${money(b.tip.amountCents)} tip` : ""}`, value: money(fareOf(b)), status: BOOKING_STATUS[b.status] });
  const completed = past.items.filter((b) => DONE.includes(b.status));
  const tips = past.items.reduce((n, b) => n + (b.tip?.amountCents ?? 0), 0);

  return {
    nav: [
      { id: "jobs", label: "Available jobs", short: "Jobs", icon: "briefcase" },
      { id: "mine", label: "My jobs", icon: "list" },
      { id: "profile", label: "Profile", icon: "file" },
      { id: "fleets", label: "Fleets", icon: "building" },
      { id: "payouts", label: "Payouts", icon: "wallet" },
    ],
    workspace: {
      // The empty state already lists the blockers, so the notice would repeat them.
      noun: "jobs available", priceLabel: "Estimated pay", closestLabel: "Shortest trip", items, notice: blockers.length ? undefined : notice,
      filters: [{ key: "Ride type", label: "Ride type", kind: "checks" }, { key: "Class", label: "Vehicle class", kind: "checks" }, { key: "Company", label: "Fleet", kind: "checks" }],
      empty: board.canAcceptJobs
        ? {
            title: classList ? `No open ${classList} rides right now` : "No open jobs right now",
            text: classList
              ? `You only see rides booked in the class of car you drive (${classList}) that fit its seats and bags. New ones show up here.`
              : "New rides that fit your vehicles show up here. Check back soon.",
          }
        : {
            title: "You can't see jobs yet",
            text: blockers.length ? blockers.map((b) => `• ${b}`).join("\n") : notice ?? "You need an approved profile and an approved vehicle.",
            href: "/dashboard/driver?view=profile", cta: "See your profile",
          },
    },
    panels: {
      mine: {
        title: "My jobs", text: `Rides you've accepted. Move each one along as you go; you can set off up to ${SET_OFF_WINDOW_HOURS} hours before pickup.`,
        stats: [{ k: String(active.items.length), v: "upcoming jobs" }, { k: String(completed.length), v: "completed jobs" }, { k: money(completed.reduce((n, b) => n + fareOf(b), 0)), v: "fares completed" }, { k: money(tips), v: "tips (all yours)" }],
        sections: [
          { title: "Upcoming and in progress", rows: active.items.map(activeRow), empty: "No accepted jobs. Pick one from Available jobs." },
          { title: "Past jobs", rows: past.items.map(pastRow), empty: "Finished and cancelled jobs show here." },
        ],
      },
      profile: {
        title: "Profile", text: "What we verify before you can take rides.", notice,
        forms: profile.verificationStatus === "SUSPENDED" ? undefined : [{
          type: "license",
          licenseNumber: profile.licenseNumber ?? "",
          licenseState: profile.licenseState ?? "",
          licenseExpiresAt: profile.licenseExpiresAt?.slice(0, 10) ?? "",
        }],
        stats: [
          { k: VERIFICATION[profile.verificationStatus], v: "verification" },
          { k: profile.licenseExpiresAt ? day(profile.licenseExpiresAt) : "Missing", v: "license expires" },
          { k: String(profile.eligibleVehicles.length), v: "vehicles you can drive" },
        ],
        sections: [
          {
            title: "Your details",
            rows: [
              { id: "license", title: "Driver's license", meta: profile.licenseNumber ? `${profile.licenseNumber} · ${profile.licenseState} · expires ${profile.licenseExpiresAt ? day(profile.licenseExpiresAt) : "—"}` : "Not added yet", status: profile.licenseNumber ? VERIFICATION[profile.verificationStatus] : "Missing" },
              { id: "address", title: "Home address", meta: profile.addressLine ? `${profile.addressLine}, ${profile.city}, ${profile.state} ${profile.postalCode}` : "Not added yet" },
              { id: "emergency", title: "Emergency contact", meta: profile.emergencyContactName ? `${profile.emergencyContactName} · ${profile.emergencyContactPhone}` : "Not added yet" },
            ],
          },
          {
            title: "Vehicles you can drive",
            rows: profile.eligibleVehicles.map((v) => ({ id: v.id, image: coverOf(v), title: `${v.make} ${v.model}`, meta: `${v.licensePlate} · ${v.provider.displayName}`, status: "Active" })),
            empty: "No approved vehicles assigned to you yet.",
          },
        ],
      },
      fleets: {
        title: "Fleets", text: "Companies you drive for, and invitations to join one.",
        stats: [{ k: String(profile.providers.length), v: "fleets joined" }, { k: String(invitations.length), v: "pending invitations" }, { k: String(profile.eligibleVehicles.length), v: "vehicles available to you" }],
        forms: [{ type: "invite-code" }],
        sections: [
          { title: "Your fleets", rows: profile.providers.map((p) => ({ id: p.id, title: p.displayName, meta: "Fleet partner", status: VERIFICATION[p.verificationStatus] })), empty: "You haven't joined a fleet yet." },
          { title: "Invitations", rows: invitations.map((i) => ({ id: i.id, title: i.provider.displayName, meta: `Expires ${when(i.expiresAt, tz)}. Ask them for the code.`, status: "Pending" })), empty: "No pending invitations for your email." },
        ],
      },
      payouts: payoutsPanel(payouts, "driver"),
    },
  };
}

// ── Provider ──

function providerNotice(p: Provider) {
  if (p.verificationStatus === "PENDING") return "Your company is in review. You can add vehicles and invite drivers now; rides start once we approve the company and each vehicle.";
  if (p.verificationStatus === "REJECTED") return `Your company wasn't approved${p.verificationNote ? `: ${p.verificationNote.replace(/[.!]?$/, ".")}` : "."} Fix your details under Company and save to send it for review again.`;
  if (p.verificationStatus === "SUSPENDED") return `Your company is suspended${p.verificationNote ? `: ${p.verificationNote}` : "."} Contact support.`;
  return undefined;
}

/** The fleet owner's dashboard menu; also used by pages outside the tabs, like a car's details. */
export const PROVIDER_NAV: DashboardConfig["nav"] = [
  { id: "fleet", label: "Fleet", icon: "car", tab: true },
  { id: "add-vehicle", label: "Add vehicle", short: "Add", icon: "plus" },
  { id: "papers", label: "Papers", icon: "file", tab: true },
  { id: "drivers", label: "Drivers", icon: "users", tab: true },
  { id: "assignments", label: "Assignments", short: "Assign", icon: "list" },
  { id: "bookings", label: "Bookings", icon: "calendar", tab: true },
  { id: "company", label: "Company", icon: "building" },
  { id: "payouts", label: "Payouts", icon: "wallet" },
];

const PAYOUT_STATUS: Record<Payouts["items"][number]["status"], string> = {
  PENDING: "Waiting for Stripe", IN_TRANSIT: "On its way", PAID: "Paid", FAILED: "Retrying",
};

async function provider(tz: string): Promise<DashboardConfig> {
  const [company, vehicles, drivers, invitations, assignments, pay, bookings, categories] = await Promise.all([
    api<Provider>("/providers/me"),
    api<Vehicle[]>("/providers/me/vehicles"),
    api<ProviderDriver[]>("/providers/me/drivers"),
    api<Invitation[]>("/providers/me/invitations"),
    api<Assignment[]>("/providers/me/assignments"),
    api<Compensation[]>("/providers/me/compensation"),
    api<Page<Booking>>("/providers/me/bookings", { query: { limit: 100 } }),
    api<Category[]>("/vehicle-categories", { auth: false }),
  ]);
  const payouts = await api<Payouts>("/providers/me/payouts").catch(() => null);
  const papers: PapersVehicle[] = vehicles
    .filter((v) => v.status !== "SUSPENDED" && v.status !== "REJECTED")
    .map((v) => ({
      id: v.id, label: `${v.year} ${v.make} ${v.model} · ${v.licensePlate}`, status: v.status,
      registrationExpiresAt: v.registrationExpiresAt.slice(0, 10), insuranceProvider: v.insuranceProvider,
      insurancePolicyNumber: v.insurancePolicyNumber, insuranceExpiresAt: v.insuranceExpiresAt.slice(0, 10),
      due: papersDue(v),
    }))
    .sort((a, b) => Number(!!b.due?.expired) - Number(!!a.due?.expired) || Number(!!b.due) - Number(!!a.due));
  const needPapers = papers.filter((p) => p.due).length;
  const papersNotice = needPapers
    ? `${needPapers} ${needPapers === 1 ? "vehicle needs" : "vehicles need"} new registration or insurance papers. Update them under Papers in the menu.`
    : undefined;
  const notice = [providerNotice(company), papersNotice].filter(Boolean).join(" ") || undefined;
  const dueOf = new Map(papers.map((p) => [p.id, p.due]));
  const driverName = new Map(drivers.map((d) => [d.id, d.user.name]));
  const completed = bookings.items.filter((b) => DONE.includes(b.status));
  const earned = new Map<string, number>();
  for (const b of completed) if (b.vehicle) earned.set(b.vehicle.id, (earned.get(b.vehicle.id) ?? 0) + fareOf(b));
  const IN_SERVICE = ["APPROVED", "AVAILABLE", "ASSIGNED"];
  const photos = classPhotos(categories.map(toVehicleCategory));

  const items: WorkItem[] = vehicles.map((v) => {
    const names = (v.assignments ?? []).map((a) => driverName.get(a.driverId)).filter(Boolean);
    const inService = IN_SERVICE.includes(v.status);
    const paused = v.status === "TEMPORARILY_UNAVAILABLE" || v.status === "MAINTENANCE";
    return {
      id: v.id,
      title: `${v.year} ${v.make} ${v.model}`,
      subtitle: names.length ? names.join(", ") : "No driver assigned",
      href: `/dashboard/provider/vehicles/${v.id}`,
      cta: "View and edit details",
      vehicle: art(v.categoryId),
      photo: carPhoto(v, photos.get(v.categoryId)),
      tint: paint(v.color, v.categoryId),
      price: (earned.get(v.id) ?? 0) / 100,
      unit: "completed fares",
      distance: earned.get(v.id) ?? 0,
      meta: `${v.licensePlate} · ${v.category?.name ?? v.categoryId}${dueOf.get(v.id) ? ` · ${dueOf.get(v.id)!.label}` : ""}`,
      status: VEHICLE_STATUS[v.status],
      facets: { Status: VEHICLE_STATUS[v.status], Class: v.category?.name ?? v.categoryId },
      action: inService
        ? { label: "Mark unavailable", done: "Unavailable", op: { kind: "vehicle.availability", id: v.id, status: "TEMPORARILY_UNAVAILABLE" } }
        : paused
          ? { label: "Make available", done: "Available", op: { kind: "vehicle.availability", id: v.id, status: "AVAILABLE" } }
          : undefined,
    };
  });

  const defaultPay = pay.find((c) => c.driverId === null);
  const percent = defaultPay?.type === "PERCENT" ? defaultPay.value / 100 : null;
  const assignable = vehicles.filter((v) => !["REJECTED", "SUSPENDED", "DRAFT"].includes(v.status));
  const bookingRow = (b: Booking): DashboardRow => ({
    id: b.id,
    title: route(b),
    meta: `${when(b.scheduledAt, tz)} · ${b.driver?.user.name ?? "No driver"} · ${b.vehicle ? b.vehicle.licensePlate : b.category.name}`,
    value: money(fareOf(b)),
    status: BOOKING_STATUS[b.status],
  });
  const revenue = completed.reduce((n, b) => n + fareOf(b), 0);

  return {
    nav: PROVIDER_NAV,
    workspace: {
      noun: "vehicles in your fleet", priceLabel: "Completed fares", closestLabel: "Top earners", items, notice,
      filters: [{ key: "Status", label: "Status", kind: "checks" }, { key: "Class", label: "Vehicle class", kind: "checks" }],
      empty: { title: "No vehicles yet", text: "Add your first vehicle with its registration and insurance details. We review each one before it can take rides.", href: "/dashboard/provider?view=add-vehicle", cta: "Add a vehicle" },
    },
    panels: {
      "add-vehicle": {
        title: "Add a vehicle", text: "Every vehicle is reviewed before it can take rides. Keep registration and insurance current; expired papers stop the vehicle automatically.", notice,
        stats: [{ k: String(vehicles.length), v: "vehicles" }, { k: String(vehicles.filter((v) => v.status === "PENDING_VERIFICATION").length), v: "in review" }, { k: String(vehicles.filter((v) => IN_SERVICE.includes(v.status)).length), v: "in service" }],
        forms: [{ type: "vehicle", categories: categories.map((c) => ({ id: c.id, name: c.name, passengers: c.passengers })) }],
        sections: [],
      },
      papers: {
        title: "Registration and insurance", notice: papersNotice,
        text: "Keep each vehicle's registration and insurance current. Expired papers stop it from taking rides. Saving sends the car to admin review until it's approved again.",
        stats: [{ k: String(papers.length), v: "vehicles" }, { k: String(papers.filter((p) => p.due?.expired).length), v: "expired" }, { k: String(papers.filter((p) => p.due && !p.due.expired).length), v: `due in ${PAPERS_WARN_DAYS} days` }],
        forms: [{ type: "papers", vehicles: papers }],
        sections: [],
      },
      drivers: {
        title: "Drivers", text: "Drivers who work with your company, and invitations you've sent.",
        stats: [{ k: String(drivers.length), v: "drivers" }, { k: String(drivers.filter((d) => d.verificationStatus === "APPROVED").length), v: "approved" }, { k: String(invitations.filter((i) => i.status === "PENDING").length), v: "invitations pending" }],
        forms: [{ type: "invite" }],
        sections: [
          { title: "Your drivers", rows: drivers.map((d) => ({ id: d.id, title: d.user.name, meta: `${d.user.email} · ${plural(d.assignments.length, "vehicle")}${d.licenseExpiresAt ? ` · license expires ${day(d.licenseExpiresAt)}` : ""}`, status: VERIFICATION[d.verificationStatus] })), empty: "No drivers yet. Invite one by email." },
          {
            title: "Invitations",
            rows: invitations.map((i) => ({
              id: i.id, title: i.email, meta: `Sent ${when(i.createdAt, tz)} · expires ${when(i.expiresAt, tz)}`,
              status: i.status === "PENDING" ? "Pending" : i.status === "ACCEPTED" ? "Accepted" : i.status === "REVOKED" ? "Revoked" : "Expired",
              actions: i.status === "PENDING" ? [{ label: "Revoke", tone: "danger" as const, op: { kind: "invite.revoke" as const, id: i.id } }] : undefined,
            })),
            empty: "No invitations sent.",
          },
        ],
      },
      assignments: {
        title: "Assignments", text: "Which driver may drive which vehicle. A driver sees jobs for the classes of the vehicles assigned to them.",
        stats: [{ k: String(assignments.length), v: "active assignments" }, { k: String(vehicles.filter((v) => !(v.assignments ?? []).length).length), v: "vehicles without a driver" }, { k: String(drivers.filter((d) => !d.assignments.length).length), v: "drivers without a vehicle" }],
        forms: [{
          type: "assign",
          vehicles: assignable.map((v) => ({ id: v.id, label: `${v.make} ${v.model} · ${v.licensePlate}` })),
          drivers: drivers.map((d) => ({ id: d.id, label: `${d.user.name}${d.verificationStatus !== "APPROVED" ? ` (${VERIFICATION[d.verificationStatus].toLowerCase()})` : ""}` })),
        }],
        sections: [{
          title: "Active assignments",
          rows: assignments.map((a) => ({ id: a.id, title: a.driver.user.name, meta: `${a.vehicle.make} ${a.vehicle.model} · ${a.vehicle.licensePlate} · since ${when(a.startsAt, tz)}`, status: VEHICLE_STATUS[a.vehicle.status], actions: [{ label: "End", tone: "danger" as const, op: { kind: "assignment.end" as const, id: a.id } }] })),
          empty: "No assignments yet.",
        }],
      },
      bookings: {
        title: "Bookings", text: "Rides your drivers have taken.",
        stats: [{ k: String(bookings.items.filter((b) => LIVE.includes(b.status)).length), v: "upcoming" }, { k: String(completed.length), v: "completed" }, { k: money(revenue), v: "completed fares" }],
        chart: completed.length ? { title: "Completed fares", caption: "Last 6 months", prefix: "$", bars: monthly(completed.map((b) => ({ at: b.completedAt ?? b.scheduledAt, value: fareOf(b) / 100 })), tz) } : undefined,
        sections: [
          { title: "Upcoming and in progress", rows: bookings.items.filter((b) => LIVE.includes(b.status)).map(bookingRow), empty: "No upcoming rides." },
          { title: "Past", rows: bookings.items.filter((b) => !LIVE.includes(b.status)).map(bookingRow), empty: "No past rides." },
        ],
      },
      company: {
        title: company.displayName, text: "Your company profile and driver pay.", notice,
        stats: [{ k: VERIFICATION[company.verificationStatus], v: "verification" }, { k: percent === null ? "Not set" : `${percent}%`, v: payouts?.payDriversOnline === false ? "driver pay (you pay drivers)" : "default driver pay" }, { k: String(vehicles.length), v: "vehicles" }],
        forms: [
          {
            type: "company", status: company.verificationStatus,
            values: {
              displayName: company.displayName, legalName: company.legalName ?? "", ein: company.ein ?? "", addressLine: company.addressLine ?? "",
              city: company.city ?? "", state: company.state ?? "", postalCode: company.postalCode ?? "", phone: company.phone ?? "",
            },
          },
          { type: "compensation", percent, online: payouts && !payouts.platformFleet ? payouts.payDriversOnline : null },
        ],
        sections: [{
          title: "Vehicle registration and insurance",
          rows: [{
            id: "papers", href: "/dashboard/provider?view=papers", title: "Update vehicle papers",
            meta: `${papers.filter((p) => p.due?.expired).length} expired · ${papers.filter((p) => p.due && !p.due.expired).length} due within ${PAPERS_WARN_DAYS} days`,
            status: papers.some((p) => p.due?.expired) ? "Expired" : undefined,
          }],
        }],
      },
      payouts: payoutsPanel(payouts, "provider"),
    },
  };
}

/**
 * Riders pay Rezerve when they book. When a ride is done the fleet's 80% is
 * split: the driver's percentage to the driver's Stripe (unless the fleet pays
 * drivers itself), the rest to the fleet's. Tips go to the driver in full.
 */
function payoutsPanel(p: Payouts | null, role: PayoutRole): PanelData {
  const state: StripeConnectState = !p ? "off" : p.platformFleet ? "platform" : !p.connected ? "off" : p.account;
  const fleet = role === "provider";
  return {
    title: "Payouts",
    text: fleet
      ? p?.payDriversOnline === false
        ? "Riders pay Rezerve when they book. When a ride is completed, your company's 80% of the fare is sent to your Stripe account, and Stripe pays it out to your bank. You pay your drivers yourself; tips go straight to them."
        : "Riders pay Rezerve when they book. When a ride is completed, your company's 80% of the fare is split: your driver's percentage goes to their Stripe account and the rest to yours. Tips go straight to the driver."
      : "Your pay for each ride and every tip are sent to your Stripe account, and Stripe pays them out to your bank. Tips are all yours: the fleet and Rezerve take none of them.",
    stats: [
      { k: { off: "Not available", platform: "Rezerve fleet", none: "Not connected", incomplete: "Setup unfinished", enabled: "Connected" }[state], v: "Stripe account" },
      { k: money(p?.owedCents ?? 0), v: "waiting to be sent" },
      { k: money(p?.paidCents ?? 0), v: "sent to Stripe" },
    ],
    forms: [{ type: "stripe-connect", role, state, owedCents: p?.owedCents ?? 0 }],
    sections: [{
      title: "Recent payouts",
      rows: (p?.items ?? []).map((i) => {
        const ride = i.reference ? `ride ${i.reference}` : "a ride";
        const title = i.kind === "tip" ? `Tip for ${ride}` : i.driverName ? `${i.driverName}'s pay for ${ride}` : fleet ? `Your share of ${ride}` : `Pay for ${ride}`;
        return {
          id: i.id,
          title: title[0].toUpperCase() + title.slice(1),
          meta: i.status === "PAID" && i.paidAt ? `Sent ${day(i.paidAt)}` : i.status === "FAILED" ? "Stripe couldn't send it yet. We'll try again." : i.driverName ? `Waiting for ${i.driverName} to connect Stripe` : `Completed ${day(i.createdAt)}`,
          value: money(i.amountCents),
          status: PAYOUT_STATUS[i.status],
        };
      }),
      empty: fleet ? "Payouts appear here as your rides are completed." : "Your ride pay and tips appear here as rides are completed.",
    }],
  };
}

// ── Admin ──

/** "45 min", "2 h 5 min", "43 h". */
const minutes = (m: number) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}`);

/** Rows with an empty value are left out. */
const rows = (pairs: [string, string | null | undefined | false][]): [string, string][] =>
  pairs.filter((p): p is [string, string] => !!p[1]);

/** A booking in full, for the admin's details panel. */
function bookingDetails(b: Booking, tz: string): WorkDetails {
  const pay = paymentTotals(b);
  const round = b.tripType === "ROUND_TRIP";
  const paidHow = b.paymentMode === "FULL" ? "Paid in full online" : b.paymentMode === "DEPOSIT" ? `${b.depositPercent ?? 0}% deposit online, rest after the ride` : "Paid to the driver";
  return {
    title: b.reference,
    subtitle: `Booked ${when(b.createdAt, tz)}`,
    status: BOOKING_STATUS[b.status],
    groups: [
      {
        heading: "Trip",
        rows: rows([
          ["Pickup", b.pickupAddress],
          ["Drop-off", b.dropoffAddress],
          [b.timing === "IMMEDIATE" ? "Requested for" : "Scheduled for", when(b.scheduledAt, tz)],
          ["Trip", round ? "Round trip" : "One way"],
          ["Distance", `${b.distanceMiles.toFixed(1)} mi · about ${minutes(b.durationMinutes)}${round ? " each way" : ""}`],
          ["Vehicle class", b.category.name],
          ["Passengers", String(b.passengers)],
          ["Notes", b.notes],
          ["Completed", b.completedAt && when(b.completedAt, tz)],
          ["Cancelled", b.cancelledAt && when(b.cancelledAt, tz)],
          ["Cancel reason", b.cancelReason],
        ]),
      },
      { heading: "Rider", rows: rows([["Name", b.customer?.name], ["Email", b.customer?.email]]), empty: "No rider details." },
      {
        heading: "Driver & vehicle",
        rows: rows([
          ["Driver", b.driver?.user.name],
          ["Fleet", b.provider?.displayName],
          ["Vehicle", b.vehicle && `${b.vehicle.year} ${b.vehicle.make} ${b.vehicle.model} · ${b.vehicle.color}`],
          ["Plate", b.vehicle?.licensePlate],
        ]),
        empty: "No driver yet.",
      },
      {
        heading: "Payment",
        rows: rows([
          ["Quoted fare", money(b.quotedFareCents)],
          ["Final fare", b.finalFareCents !== null && money(b.finalFareCents)],
          ["How", paidHow],
          ["Paid", pay.paid > 0 && money(pay.paid)],
          ["Refunded", pay.refunded > 0 && money(pay.refunded)],
          ["Still due", b.paymentMode !== null && pay.due > 0 && b.status !== "CANCELLED" && money(pay.due)],
          ["Tip", pay.tip > 0 && money(pay.tip)],
        ]),
      },
    ],
  };
}

/** "1 Main St, Arlington, VA 22201", or null when nothing is filled in. */
const address = (a: { addressLine: string | null; city: string | null; state: string | null; postalCode: string | null }) =>
  [a.addressLine, a.city, [a.state, a.postalCode].filter(Boolean).join(" ")].filter(Boolean).join(", ") || null;

const carName = (v: { year: number; make: string; model: string }) => `${v.year} ${v.make} ${v.model}`;

/** What's held for payees, or what was sent to them, for the admin's details panel. */
function payoutDetails(kind: "held" | "paid", s: PayoutSummary, tz: string): RowDetails {
  const who = (p: { type: string; name: string }) => `${p.name} (${p.type === "DRIVER" ? "driver" : "fleet"})`;
  return {
    title: kind === "held" ? "Held for fleets and drivers" : "Sent to fleets and drivers",
    subtitle: kind === "held"
      ? "Their share of completed rides, kept until they connect Stripe or a failed transfer is retried."
      : "Transferred to their Stripe accounts.",
    groups: [
      { heading: "Total", rows: [[kind === "held" ? "Held now" : "Sent so far", money(s.totalCents)]] },
      {
        heading: kind === "held" ? "Held for" : "Sent to",
        rows: s.byPayee.map((g) => [who(g.payee), `${money(g.amountCents)} · ${plural(g.count, "payout")}`]),
        empty: kind === "held" ? "Nothing held right now." : "Nothing sent yet.",
      },
      {
        heading: "Latest payouts",
        rows: s.latest.map((p) => [
          p.reference ?? "Tip",
          [
            money(p.amountCents),
            who(p.payee),
            kind === "paid"
              ? `sent ${when(p.paidAt ?? p.createdAt, tz)}`
              : p.status === "FAILED" ? `transfer failed${p.failureReason ? `: ${p.failureReason}` : ""}` : `waiting for Stripe since ${when(p.createdAt, tz)}`,
          ].join(" · "),
        ]),
        empty: kind === "held" ? "Nothing held right now." : "Nothing sent yet.",
      },
    ],
  };
}

/** A driver in full, for the admin's details panel. */
function driverDetails(d: AdminDriver, tz: string, pictures: string[] = []): RowDetails {
  const fleets = d.providers ?? [];
  const cars = d.assignments ?? [];
  return {
    title: d.user.name,
    subtitle: d.user.email,
    photos: pictures,
    status: VERIFICATION[d.verificationStatus],
    groups: [
      {
        heading: "Account",
        rows: rows([
          ["Email", d.user.email],
          ["Phone", d.user.phone],
          ["Account", d.user.status === "SUSPENDED" ? "Suspended (signed out everywhere)" : "Active"],
          ["Joined", d.user.createdAt && when(d.user.createdAt, tz)],
        ]),
      },
      {
        heading: "Driver's license",
        rows: rows([
          ["Number", d.licenseNumber],
          ["State", d.licenseState],
          ["Expires", d.licenseExpiresAt && day(d.licenseExpiresAt)],
        ]),
        empty: "No license details yet.",
      },
      {
        heading: "Personal",
        rows: rows([
          ["Date of birth", d.dateOfBirth && day(d.dateOfBirth)],
          ["Address", address(d)],
          ["Emergency contact", [d.emergencyContactName, d.emergencyContactPhone].filter(Boolean).join(" · ")],
        ]),
        empty: "No personal details yet.",
      },
      { heading: "Verification", rows: rows([["Status", VERIFICATION[d.verificationStatus]], ["Note", d.verificationNote]]) },
      { heading: "Fleets", rows: fleets.map((f, i) => [fleets.length > 1 ? `Fleet ${i + 1}` : "Fleet", f.provider.displayName]), empty: "Not with a fleet." },
      { heading: "Cars they drive", rows: cars.map((a) => [a.vehicle.licensePlate, carName(a.vehicle)]), empty: "No car assigned." },
    ],
    links: docLinks(d.documents),
  };
}

/** A fleet in full, for the admin's details panel. `cars` are its vehicles from the admin's vehicle list. */
function fleetDetails(p: AdminProvider, cars: Vehicle[], pictures: string[] = []): RowDetails {
  const drivers = p.drivers ?? [];
  return {
    title: p.displayName,
    photos: pictures,
    subtitle: p.isPlatform ? "Platform fleet: keeps the full fare" : `${plural(p._count.vehicles, "vehicle")} · ${plural(p._count.drivers, "driver")}`,
    status: VERIFICATION[p.verificationStatus],
    groups: [
      {
        heading: "Company",
        rows: rows([
          ["Legal name", p.legalName],
          ["EIN", p.ein],
          ["Address", address(p)],
          ["Phone", p.phone],
        ]),
      },
      { heading: "Verification", rows: rows([["Status", VERIFICATION[p.verificationStatus]], ["Note", p.verificationNote]]) },
      {
        heading: `Vehicles (${p._count.vehicles})`,
        rows: cars.map((v) => [v.licensePlate, `${carName(v)} · ${VEHICLE_STATUS[v.status]}`]),
        empty: p._count.vehicles ? "Not in the latest 100 vehicles." : "No vehicles yet.",
      },
      {
        heading: `Drivers (${drivers.length})`,
        rows: drivers.map(({ driver }) => [driver.user.name, `${driver.user.email} · ${VERIFICATION[driver.verificationStatus]}`]),
        empty: "No drivers yet.",
      },
    ],
    links: docLinks(p.documents),
  };
}

/** A vehicle in full, for the admin's details panel, with all its photos (or its class photo when it has none). */
function vehicleDetails(v: Vehicle, classPhoto?: string): RowDetails {
  const own = (v.photos ?? []).map((p) => absoluteMediaUrl(p.url)).filter((u): u is string => !!u);
  return {
    title: carName(v),
    subtitle: `${v.licensePlate} · ${v.provider?.displayName ?? "Unknown fleet"}`,
    status: VEHICLE_STATUS[v.status],
    photos: own.length ? own : classPhoto ? [classPhoto] : [],
    groups: [
      {
        heading: "Car",
        rows: rows([
          ["Class", v.category?.name ?? v.categoryId],
          ["Color", v.color],
          ["Seats", String(v.passengerCapacity)],
          ["Luggage", String(v.luggageCapacity)],
          ["Fleet", v.provider?.displayName],
        ]),
      },
      {
        heading: "Registration",
        rows: rows([
          ["Plate", `${v.licensePlate} (${v.registrationState})`],
          ["VIN", v.vin],
          ["Expires", day(v.registrationExpiresAt)],
        ]),
      },
      {
        heading: "Insurance",
        rows: rows([
          ["Company", v.insuranceProvider],
          ["Policy", v.insurancePolicyNumber],
          ["Expires", day(v.insuranceExpiresAt)],
        ]),
      },
      { heading: "Status", rows: rows([["Status", VEHICLE_STATUS[v.status]], ["Note", v.statusNote], ["Photos", own.length ? `${own.length} of 6` : "None yet (showing the class photo)"]]) },
    ],
  };
}

async function admin(tz: string): Promise<DashboardConfig> {
  const [bookings, pendingDrivers, pendingProviders, pendingVehicles, drivers, providers, vehicles, audit, categories] = await Promise.all([
    api<Page<Booking>>("/admin/bookings", { query: { limit: 100 } }),
    api<Page<AdminDriver>>("/admin/drivers", { query: { status: "PENDING", limit: 50 } }),
    api<Page<AdminProvider>>("/admin/providers", { query: { status: "PENDING", limit: 50 } }),
    api<Page<Vehicle>>("/admin/vehicles", { query: { status: "PENDING_VERIFICATION", limit: 50 } }),
    api<Page<AdminDriver>>("/admin/drivers", { query: { limit: 100 } }),
    api<Page<AdminProvider>>("/admin/providers", { query: { limit: 100 } }),
    api<Page<Vehicle>>("/admin/vehicles", { query: { limit: 100 } }),
    api<Page<AuditEntry>>("/admin/audit-logs", { query: { limit: 50 } }),
    api<Category[]>("/admin/vehicle-categories"),
  ]);
  const [paymentSettings, siteContent, payoutTotals, revenue] = await Promise.all([
    api<PaymentSettings>("/admin/settings").catch(() => null),
    api<{ trustFacts: string[]; updatedAt: string | null }>("/admin/site-content").catch(() => null),
    api<PayoutTotals>("/admin/payouts").catch(() => null),
    api<Revenue>("/admin/revenue", { query: { range: "year", tz } }).catch(() => null),
  ]);

  const decide = (entity: "drivers" | "providers" | "vehicles", id: string): RowAction[] => [
    { label: "Approve", tone: "primary", op: { kind: "verify", entity, id, decision: "APPROVED" } },
    { label: "Reject", tone: "danger", ask: "Reason for rejecting", op: { kind: "verify", entity, id, decision: "REJECTED" } },
  ];
  const suspendOrRestore = (entity: "drivers" | "providers" | "vehicles", id: string, suspended: boolean): RowAction[] =>
    suspended
      ? [{ label: "Reinstate", op: { kind: "verify", entity, id, decision: "APPROVED" } }]
      : [{ label: "Suspend", tone: "danger", ask: "Reason for suspending", op: { kind: "verify", entity, id, decision: "SUSPENDED" } }];

  const fleetCars = (providerId: string) => vehicles.items.filter((v) => v.providerId === providerId);

  const photos = classPhotos(categories.map(toVehicleCategory));
  /** A car's cover photo, or its class photo when the fleet hasn't added one. */
  const carPic = (car: { categoryId?: string; photos?: { url: string }[] }) => coverOf(car) ?? (car.categoryId ? photos.get(car.categoryId)?.src : undefined);
  const present = (list: (string | undefined)[]) => list.filter((u): u is string => !!u);
  /** A driver's selfie, then each car they drive. */
  const driverPics = (d: AdminDriver) => present([selfieOf(d.documents), ...(d.assignments ?? []).map((a) => carPic(a.vehicle))]);
  /** Row photo: the selfie, else a car they drive (its own photo first, then its class photo). */
  const driverThumb = (d: AdminDriver) => {
    const cars = (d.assignments ?? []).map((a) => a.vehicle);
    return selfieOf(d.documents) ?? present(cars.map((c) => coverOf(c)))[0] ?? present(cars.map(carPic))[0];
  };
  /** One photo per fleet car (up to 12). */
  const fleetPics = (cars: Vehicle[]) => present(cars.map(carPic)).slice(0, 12);
  /** Row photo: the first car with its own photo, else the first car's class photo. */
  const fleetThumb = (cars: Vehicle[]) => present(cars.map((c) => coverOf(c)))[0] ?? present(cars.map(carPic))[0];
  const items: WorkItem[] = bookings.items.map((b) => ({
    id: b.id,
    photo: carPhoto(b.vehicle, photos.get(b.category.id)),
    title: b.reference,
    subtitle: `${route(b)} · ${when(b.scheduledAt, tz)}`,
    vehicle: art(b.category.id),
    tint: paint(b.vehicle?.color, b.category.id),
    price: fareOf(b) / 100,
    unit: "fare",
    distance: fareOf(b),
    meta: b.driver ? `${b.driver.user.name} · ${b.provider?.displayName ?? ""}` : "No driver yet",
    status: BOOKING_STATUS[b.status],
    facets: { Status: BOOKING_STATUS[b.status], Class: b.category.name },
    details: bookingDetails(b, tz),
  }));

  const pendingCount = pendingDrivers.items.length + pendingProviders.items.length + pendingVehicles.items.length;
  const byStatus = (s: BookingStatus[]) => bookings.items.filter((b) => s.includes(b.status)).length;
  const done = bookings.items.filter((b) => DONE.includes(b.status));

  return {
    nav: [
      { id: "queue", label: "Bookings", icon: "list", tab: true },
      { id: "overview", label: "Overview", icon: "overview", tab: true },
      { id: "verification", label: "Verification", short: "Verify", icon: "shield", tab: true },
      { id: "people", label: "Drivers & fleets", short: "People", icon: "users", tab: true },
      { id: "vehicles", label: "Vehicles", icon: "car" },
      { id: "pricing", label: "Vehicle classes", short: "Classes", icon: "car" },
      { id: "site", label: "Site content", icon: "text" },
      { id: "audit", label: "Audit log", icon: "scroll" },
    ],
    workspace: {
      noun: "recent bookings", priceLabel: "Fare", closestLabel: "Highest fare", items,
      filters: [{ key: "Status", label: "Status", kind: "checks" }, { key: "Class", label: "Vehicle class", kind: "checks" }],
      empty: { title: "No bookings yet", text: "Bookings appear here as riders make them." },
    },
    panels: {
      overview: {
        title: "Platform overview",
        text: revenue ? "How the marketplace is running. Fares count every completed ride; live rides come from the latest 100 bookings." : "How the marketplace is running, from the latest 100 bookings.",
        stats: [
          { k: String(byStatus(LIVE)), v: "upcoming or live rides" },
          { k: String(pendingCount), v: "awaiting verification" },
          // Without the revenue figures (older API), fall back to the latest 100 bookings.
          revenue ? revenueStat(revenue) : { k: money(done.reduce((n, b) => n + fareOf(b), 0)), v: "completed fares" },
        ],
        chart: revenue
          ? revenueChart(revenue)
          : done.length ? { title: "Completed fares", caption: "Last 6 months", prefix: "$", bars: monthly(done.map((b) => ({ at: b.completedAt ?? b.scheduledAt, value: fareOf(b) / 100 })), tz) } : undefined,
        sections: [{
          title: "Needs attention",
          rows: [
            { id: "searching", title: "Rides without a driver", meta: "Still looking for a driver", value: String(byStatus(["SEARCHING"])), status: byStatus(["SEARCHING"]) ? "Review" : undefined, href: `/dashboard/admin?status=${encodeURIComponent(BOOKING_STATUS.SEARCHING)}` },
            { id: "verify", title: "Verification queue", meta: "Drivers, fleets and vehicles", value: String(pendingCount), status: pendingCount ? "Review" : undefined, href: "/dashboard/admin?view=verification" },
          ],
        }, {
          title: "Fleet payouts",
          rows: [
            { id: "held", title: "Held for fleets", meta: "Their 80% of completed rides, waiting for the fleet to connect Stripe (or for a retry)", value: money(payoutTotals?.heldCents ?? 0), status: payoutTotals?.heldCents ? "Waiting" : undefined, details: payoutTotals?.held && payoutDetails("held", payoutTotals.held, tz) },
            { id: "paid", title: "Sent to fleets", meta: "Transferred to fleets' Stripe accounts", value: money(payoutTotals?.paidCents ?? 0), details: payoutTotals?.paid && payoutDetails("paid", payoutTotals.paid, tz) },
          ],
        }],
      },
      verification: {
        title: "Verification", text: "Applications waiting for a decision. Approving checks the required details and expiry dates; every decision is audited.",
        stats: [{ k: String(pendingDrivers.items.length), v: "drivers" }, { k: String(pendingProviders.items.length), v: "fleets" }, { k: String(pendingVehicles.items.length), v: "vehicles" }],
        sections: [
          { title: "Drivers", rows: pendingDrivers.items.map((d) => ({ id: d.id, title: d.user.name, meta: `${d.user.email} · ${d.licenseNumber ? `license ${d.licenseNumber} (${d.licenseState}) expires ${d.licenseExpiresAt ? day(d.licenseExpiresAt) : "—"}` : "no license details yet"}${missingDocsNote(d.documents, ROLE_DOCS.driver)}`, links: docLinks(d.documents), status: "Review", actions: decide("drivers", d.id), image: driverThumb(d), imageShape: "round" as const, details: driverDetails(d, tz, driverPics(d)) })), empty: "No drivers waiting." },
          { title: "Fleets", rows: pendingProviders.items.map((p) => ({ id: p.id, title: p.displayName, meta: `${p.legalName ?? "No legal name"} · EIN ${p.ein ?? "missing"} · ${p.city ?? "no address"}${missingDocsNote(p.documents, ROLE_DOCS.provider)}`, links: docLinks(p.documents), status: "Review", actions: decide("providers", p.id), image: fleetThumb(fleetCars(p.id)), details: fleetDetails(p, fleetCars(p.id), fleetPics(fleetCars(p.id))) })), empty: "No fleets waiting." },
          { title: "Vehicles", rows: pendingVehicles.items.map((v) => ({ id: v.id, image: coverOf(v), title: `${v.year} ${v.make} ${v.model}`, meta: `${v.provider?.displayName ?? ""} · ${v.licensePlate} · VIN ${v.vin} · insurance to ${day(v.insuranceExpiresAt)} · registration to ${day(v.registrationExpiresAt)}`, status: "Review", actions: decide("vehicles", v.id), details: vehicleDetails(v, photos.get(v.categoryId)?.src) })), empty: "No vehicles waiting." },
        ],
      },
      people: {
        title: "Drivers & fleets", text: "Suspend a driver or fleet to stop them taking rides. Suspending an account signs the person out everywhere.",
        stats: [{ k: String(drivers.items.length), v: "drivers" }, { k: String(providers.items.length), v: "fleets" }, { k: String(drivers.items.filter((d) => d.user.status === "SUSPENDED").length), v: "suspended accounts" }],
        sections: [
          {
            title: "Drivers",
            rows: drivers.items.map((d) => ({
              id: d.id, title: d.user.name, meta: `${d.user.email}${d.user.status === "SUSPENDED" ? " · account suspended" : ""}`, status: VERIFICATION[d.verificationStatus],
              image: driverThumb(d), imageShape: "round" as const,
              details: driverDetails(d, tz, driverPics(d)),
              actions: [
                ...(d.verificationStatus === "PENDING" ? [] : suspendOrRestore("drivers", d.id, d.verificationStatus === "SUSPENDED")),
                d.user.status === "SUSPENDED"
                  ? { label: "Restore account", ask: "Reason for restoring", op: { kind: "user.status" as const, id: d.user.id, status: "ACTIVE" as const } }
                  : { label: "Suspend account", tone: "danger" as const, ask: "Reason for suspending the account", op: { kind: "user.status" as const, id: d.user.id, status: "SUSPENDED" as const } },
              ],
            })),
            empty: "No drivers yet.",
          },
          {
            title: "Fleets",
            rows: providers.items.map((p) => ({ id: p.id, title: p.displayName, meta: `${p.isPlatform ? "Platform fleet · " : ""}${p._count.vehicles} vehicles · ${p._count.drivers} drivers`, status: VERIFICATION[p.verificationStatus], image: fleetThumb(fleetCars(p.id)), details: fleetDetails(p, fleetCars(p.id), fleetPics(fleetCars(p.id))), actions: p.verificationStatus === "PENDING" ? undefined : suspendOrRestore("providers", p.id, p.verificationStatus === "SUSPENDED") })),
            empty: "No fleets yet.",
          },
        ],
      },
      vehicles: {
        title: "Vehicles", text: "Every vehicle on the platform. Suspend one to take it off the road.",
        stats: [{ k: String(vehicles.items.length), v: "vehicles" }, { k: String(vehicles.items.filter((v) => ["APPROVED", "AVAILABLE", "ASSIGNED"].includes(v.status)).length), v: "in service" }, { k: String(vehicles.items.filter((v) => v.status === "SUSPENDED").length), v: "suspended" }],
        sections: [{
          title: "All vehicles",
          rows: vehicles.items.map((v) => ({
            id: v.id, title: `${v.year} ${v.make} ${v.model} · ${v.licensePlate}`, meta: `${v.provider?.displayName ?? ""} · ${v.category?.name ?? v.categoryId} · insurance to ${day(v.insuranceExpiresAt)}`, status: VEHICLE_STATUS[v.status],
            image: coverOf(v),
            details: vehicleDetails(v, photos.get(v.categoryId)?.src),
            links: (v.photos ?? []).map((p, i) => ({ label: `Photo ${i + 1}`, href: absoluteMediaUrl(p.url)! })),
            actions: [
              ...(v.status === "PENDING_VERIFICATION" || v.status === "DRAFT" ? [] : suspendOrRestore("vehicles", v.id, v.status === "SUSPENDED")),
              ...(v.photos?.length ? [{ label: "Remove photos", tone: "danger" as const, confirm: `Remove all ${v.photos.length} photo${v.photos.length === 1 ? "" : "s"} of this car?`, op: { kind: "vehicle.clearPhotos" as const, id: v.id } }] : []),
            ],
          })),
          empty: "No vehicles yet.",
        }],
      },
      pricing: {
        title: "Vehicle classes",
        text: "What riders see for each class on the website (photo, description, capacity, wait time) and how it's priced. Changes show on the site on the next page load. Each vehicle class is priced by distance in 50 km bands, each with its own rate per km. A 120 km trip pays the first band's rate for 0–50 km, the second band's for 50–100 km and the third band's for the last 20 km. The last band's rate keeps applying beyond it. New prices apply to new quotes; booked rides keep their price.",
        stats: [
          { k: String(categories.filter((c) => c.active).length), v: "active vehicle classes" },
          { k: categories.length ? `${money(Math.min(...categories.map((c) => c.perKmBandCents[0])))}/km` : "—", v: "lowest first-band rate" },
          { k: String(audit.items.filter((a) => a.action.startsWith("category.")).length), v: "recent price changes" },
        ],
        forms: [...(paymentSettings ? [{ type: "payments" as const, settings: paymentSettings }] : []), {
          type: "pricing",
          categories: categories.map((c) => {
            const shown = toVehicleCategory(c);
            return {
              id: c.id, name: c.name, active: c.active, baseFareCents: c.baseFareCents, minimumFareCents: c.minimumFareCents, perKmBandCents: c.perKmBandCents,
              display: {
                description: shown.description, examples: shown.examples, etaLabel: shown.eta,
                passengers: c.passengers, luggage: c.luggage,
                imageAlt: shown.imageAlt, photoCredit: c.photoCredit ?? "",
                imageSrc: shown.image, uploaded: !!c.imageUrl,
              },
            };
          }),
        }],
        sections: [],
      },
      site: {
        title: "Site content",
        text: "Text on the public website that you can change without a release. Changes show on the next page load.",
        stats: [
          { k: String((siteContent?.trustFacts.length || TRUST_FACTS.length)), v: "facts in the home page strip" },
          { k: siteContent?.trustFacts.length ? "Custom" : "Default", v: "fact list in use" },
          { k: siteContent?.updatedAt && siteContent.trustFacts.length ? when(siteContent.updatedAt, tz) : "—", v: "last changed" },
        ],
        notice: siteContent ? undefined : "Couldn't load the site content from the API. Try again in a moment.",
        forms: siteContent ? [{
          type: "trust-facts" as const,
          facts: siteContent.trustFacts.length ? siteContent.trustFacts : [...TRUST_FACTS],
          defaults: [...TRUST_FACTS],
          usingDefaults: !siteContent.trustFacts.length,
        }] : [],
        sections: [],
      },
      audit: {
        title: "Audit log", text: "Sensitive changes, newest first.",
        stats: [{ k: String(audit.items.length), v: "recent events" }, { k: String(audit.items.filter((a) => a.action.endsWith(".approved")).length), v: "approvals" }, { k: String(audit.items.filter((a) => /suspend|reject/.test(a.action)).length), v: "rejections and suspensions" }],
        sections: [{ title: "Recent activity", rows: audit.items.map((a) => ({ id: a.id, title: `${a.action} · ${a.entityType}`, meta: `${a.actor?.name ?? "System"} · ${when(a.createdAt, tz)} · ${a.entityId}` })), empty: "Nothing recorded yet." }],
      },
    },
  };
}

const LOADERS: Record<Role, (tz: string) => Promise<DashboardConfig>> = { customer, driver, provider, admin };

/** Builds the signed-in user's dashboard from the API. */
export async function loadDashboard(user: SessionUser): Promise<DashboardConfig> {
  return LOADERS[user.role](await viewerTimeZone());
}


/** Documents each role must upload, for the "not uploaded yet" note in admin review. */
const ROLE_DOCS: Record<"driver" | "provider", DocumentType[]> = {
  driver: ["LICENSE_FRONT", "LICENSE_BACK", "INSURANCE", "SELFIE"],
  provider: ["BUSINESS_REGISTRATION", "EIN_LETTER", "INSURANCE", "OWNER_ID", "SELFIE"],
};

/** Links to someone's registration documents, for the admin reviewing them (served by /api/documents). */
function docLinks(docs: OnboardingDocument[] = []) {
  return docs.map((doc) => ({
    label: `View ${DOCUMENTS[doc.type].label}${doc.expiresAt ? ` (expires ${day(doc.expiresAt)})` : ""}`,
    href: `/api/documents/${doc.id}`,
  }));
}

/** The driver's or owner's uploaded selfie, shown through the signed-in documents route. */
function selfieOf(docs: OnboardingDocument[] = []) {
  const doc = docs.find((d) => d.type === "SELFIE");
  return doc ? `/api/documents/${doc.id}` : undefined;
}

/** Says which required documents haven't been uploaded yet. */
function missingDocsNote(docs: OnboardingDocument[] = [], required: DocumentType[]) {
  const has = new Set(docs.map((doc) => doc.type));
  const missing = required.filter((t) => !has.has(t)).map((t) => DOCUMENTS[t].label);
  return missing.length ? ` · missing ${missing.join(", ")}` : "";
}

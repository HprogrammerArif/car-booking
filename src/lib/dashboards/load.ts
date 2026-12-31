import "server-only";
import { connection } from "next/server";
import { driverSetup, fleetSetup } from "./setup";
import { formatPhone } from "@/lib/phone";
import { api } from "@/lib/api/server";
import type {
  AdminCustomer, AdminDriver, AdminProvider, AdminStats, Assignment, AuditEntry, Booking, BookingStatus, Category, Compensation, DriverEarnings, DriverHistory,
  DriverCar, DriverCarOffer, FleetDriverCar, OwnerOperator, DriverInvitation, DriverProfile, FleetEarnings, FleetHistory, Invitation, Job, Me, OpenJob, Page, Payouts, PayoutItem, PayoutTotals, Provider, ProviderDriver, Vehicle, AdminFixedRoute, SavedPlace,
  CarPhoto,
  OnboardingDocument,
  AdminSafetyReport,
} from "@/lib/api/types";
import type { Role, SessionUser } from "@/lib/auth/roles";
import { BOOKING_STATUS, day, duration, miles, money, VEHICLE_STATUS, VERIFICATION, when } from "@/lib/format";
import { viewerTimeZone } from "@/lib/time-zone";
import { PAPERS_WARN_DAYS, papersDue } from "./papers";
import { isSavedAccent } from "@/lib/accent";
import { EMPTY_QUERY, listQuery, type BookingCounts } from "./admin-bookings";
import { TRUST_FACTS } from "@/lib/mock/content";
import { absoluteMediaUrl, getFleet, toVehicleCategory } from "@/lib/catalog";
import { revenueChart, revenueStat, type Revenue } from "./revenue";
import type {
  AccountSettings, DashboardConfig, DashboardRow, DashboardSection, ListFilter, OpenJobItem, PanelData, PapersVehicle, PaymentSettings, PayoutRole, RowAction, RowButton, ScheduleDay, StripeConnectState, WorkItem,
} from "./types";
import { pickupWhen, pickupZone } from "@/lib/pickup-time";
import { seatsLabel } from "@/lib/ride-extras";
import {
  adminBookingItem, adminHref, docLinks, adminRows, art, customerRow, minutes, bookingImage, AUDIT_FILTERS, auditRow, carName, carPhoto, CLASS_PAINT, classPhotos, coverOf, customerRideRow, DONE, driverPastRow, driverPay,
  fareOf, fleetBookingRow, LIVE, nextRideSpot, rideHref, PAST_STATE_FILTER, STATE_FILTER, monthly, paint, PAYOUT_FILTERS, payoutRow, plural, route, safetyRow,
} from "./rows";

// ── Customer ──

async function customer(tz: string): Promise<DashboardConfig> {
  // "In 3 hours" depends on now: render per request.
  await connection();
  const [categories, upcomingPage, cancelledPage, donePage] = await Promise.all([
    api<Category[]>("/vehicle-categories", { auth: false }),
    api<Page<Booking>>("/bookings", { query: { state: "upcoming", limit: 100 } }),
    api<Page<Booking>>("/bookings", { query: { state: "cancelled", limit: 20 } }),
    api<Page<Booking>>("/bookings", { query: { state: "done", limit: 100 } }),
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

  const upcoming = [...upcomingPage.items].sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt));
  const completed = donePage.items;
  const spent = completed.reduce((n, b) => n + fareOf(b), 0);
  // Counted from the latest 100 completed rides; riders rarely have more.
  const many = donePage.nextCursor ? "+" : "";

  const [next, ...later] = upcoming;

  return {
    // Riders come to check a trip: open on My rides. The vehicle classes are how to book one.
    nav: CUSTOMER_NAV,
    workspaceView: "book",
    workspace: {
      noun: "vehicle classes", nounOne: "vehicle class", priceLabel: "Minimum fare", items, favourites: true, closestLabel: "Recommended",
      filters: [{ key: "Class", label: "Vehicle class", kind: "checks" }, { key: "Seats", label: "Seats", kind: "pills" }, { key: "Luggage", label: "Luggage", kind: "pills" }],
      empty: { title: "No vehicle classes yet", text: "Check back soon." },
    },
    panels: {
      rides: {
        title: "My rides", text: "Open a ride to track it, change it before a driver accepts, cancel it or get its receipt.",
        action: { label: "Book a ride", href: "/book" },
        spotlight: next ? nextRideSpot(next, photos) : undefined,
        stats: [],
        tabs: true,
        sections: [
          {
            title: next ? "Later rides" : "Upcoming rides", tab: "Upcoming", rows: later.map((b) => customerRideRow(b, photos)),
            empty: next ? "No other rides booked. Your next ride is above." : "No upcoming rides. Book one and it shows here.",
          },
          {
            title: "Past rides", tab: "Past", rows: completed.slice(0, 20).map((b) => customerRideRow(b, photos)), empty: "Your finished rides show here.",
            list: { source: "customer.rides", fixed: { state: "done" }, nextCursor: completed.length > 20 ? completed[19].id : donePage.nextCursor, search: "Search by reference or place", months: true },
          },
          {
            title: "Cancelled rides", tab: "Cancelled", rows: cancelledPage.items.map((b) => customerRideRow(b, photos)), empty: "No cancelled rides.",
            list: { source: "customer.rides", fixed: { state: "cancelled" }, nextCursor: cancelledPage.nextCursor, search: "Search by reference or place", months: true },
          },
        ],
      },
      receipts: {
        title: "Receipts", text: "Every completed ride and its fare. Open a ride for its receipt.",
        stats: [{ k: `${completed.length}${many}`, v: "completed rides" }, { k: completed.length ? money(Math.round(spent / completed.length)) : "$0", v: "average fare" }, { k: money(spent), v: "total fares" }],
        chart: completed.length ? { title: "Monthly ride fares", caption: "Last 6 months", prefix: "$", bars: monthly(completed.map((b) => ({ at: b.completedAt ?? b.scheduledAt, value: fareOf(b) / 100 })), tz) } : undefined,
        sections: [{
          title: "Completed rides", rows: completed.slice(0, 20).map((b) => customerRideRow(b, photos)), empty: "No completed rides yet.",
          list: { source: "customer.receipts", nextCursor: completed.length > 20 ? completed[19].id : donePage.nextCursor, search: "Search by reference or place", months: true },
        }],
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
  if (profile.providers.length === 0) return "You're approved. Join a fleet with an invitation code, or apply to drive for yourself under Fleets & cars.";
  if (!profile.canAcceptJobs) return "You're approved, but none of your assigned vehicles can take rides right now (not approved, or papers expired). Ask your fleet.";
  return undefined;
}

/** Accepted jobs still under way: the driver can navigate and reach the rider. */
const UNDER_WAY: BookingStatus[] = ["DRIVER_ASSIGNED", "CONFIRMED", "DRIVER_EN_ROUTE", "DRIVER_ARRIVED", "IN_PROGRESS"];

/** Directions in the driver's maps app: to the pickup, or to the drop-off once the trip started. */
function directions(lat: number, lng: number): RowButton[] {
  const at = `${lat},${lng}`;
  return [
    { label: "Google Maps", href: `https://www.google.com/maps/dir/?api=1&destination=${at}`, icon: "navigate" },
    { label: "Apple Maps", href: `https://maps.apple.com/?daddr=${at}`, icon: "navigate" },
    { label: "Waze", href: `https://waze.com/ul?ll=${at}&navigate=yes`, icon: "navigate" },
  ];
}

/** Who the driver calls: the passenger when someone booked for them, else the rider who booked. */
function contactButtons(b: Booking): RowButton[] {
  const person = b.passengerName && b.passengerPhone
    ? { name: b.passengerName, phone: b.passengerPhone }
    : b.customer?.phone ? { name: b.customer.name, phone: b.customer.phone } : null;
  if (!person) return [];
  const first = person.name.trim().split(/\s+/)[0] || "rider";
  const tel = person.phone.replace(/[^\d+]/g, "");
  return [
    { label: `Call ${first}`, href: `tel:${tel}`, icon: "phone" },
    { label: `Text ${first}`, href: `sms:${tel}`, icon: "message" },
  ];
}

/** A driver's next step on an accepted job (set off, arrived, start, finish), and releasing it before setting off. */
export function driverJobActions(b: Booking, tz: string): RowAction[] {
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
  // At the pickup: once the free waiting time is up, the driver may cancel for a rider who never came.
  if (b.status === "DRIVER_ARRIVED") {
    const early = !!b.noShowAt && Date.parse(b.noShowAt) > Date.now();
    actions.push({
      label: "Rider didn't show", tone: "danger", op: { kind: "job.noShow", id: b.id },
      disabled: early ? `Free waiting time runs until ${new Date(b.noShowAt!).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: tz })}. Call the rider first.` : undefined,
      confirm: "Cancel this ride because the rider didn't show? Make sure you tried calling them. The cancellation fee is kept for you and your fleet, and the rider is refunded the rest.",
    });
  }
  if (b.status === "DRIVER_ASSIGNED" || b.status === "CONFIRMED") actions.push({ label: "Release", tone: "danger", op: { kind: "job.release", id: b.id }, confirm: "Give this ride back? It goes back on the job board for other drivers." });
  return actions;
}

/** Where the driver heads now, for the big Directions button: the pickup, or the drop-off once the trip started. */
export function driverHeading(b: Booking): { href: string; label: string } | null {
  if (!UNDER_WAY.includes(b.status)) return null;
  const started = b.status === "IN_PROGRESS";
  // By the hour, the rider picks the stops: no drop-off to head to.
  if (started && b.tripType === "HOURLY") return null;
  const [lat, lng, address] = started ? [b.dropoffLat, b.dropoffLng, b.dropoffAddress] : [b.pickupLat, b.pickupLng, b.pickupAddress];
  return { href: directions(lat, lng)[0].href, label: `${started ? "Drop-off" : "Pickup"}: ${address.split(",")[0]}` };
}

/** Directions and calling the rider, while the job is under way. */
export function driverJobButtons(b: Booking): RowButton[] {
  if (!UNDER_WAY.includes(b.status)) return [];
  const started = b.status === "IN_PROGRESS";
  return [...directions(started ? b.dropoffLat : b.pickupLat, started ? b.dropoffLng : b.pickupLng), ...contactButtons(b)];
}

/** The driver's dashboard menu; also used by pages outside the tabs, like a ride's page. */
export const DRIVER_NAV: DashboardConfig["nav"] = [
  { id: "jobs", label: "Available jobs", short: "Jobs", icon: "briefcase", tab: true },
  { id: "mine", label: "My jobs", icon: "list", tab: true },
  { id: "history", label: "Ride history", short: "History", icon: "clock", tab: true },
  { id: "payouts", label: "Earnings & payouts", short: "Earnings", icon: "wallet", tab: true },
  { id: "fleets", label: "Fleets & cars", short: "Fleets", icon: "building" },
  { id: "profile", label: "Profile", icon: "file" },
];

/** Every dashboard ends its menu with the account settings. */
export const ACCOUNT_NAV: DashboardConfig["nav"][number] = { id: "account", label: "Account", icon: "user" };

/** The rider's dashboard menu. */
export const CUSTOMER_NAV: DashboardConfig["nav"] = [
  { id: "rides", label: "My rides", icon: "calendar", tab: true },
  { id: "book", label: "Book a ride", short: "Book", icon: "car", tab: true },
  { id: "receipts", label: "Receipts", icon: "receipt", tab: true },
];

/** Days from today to a calendar date. */
function daysUntil(iso: string) {
  const today = Date.parse(new Date().toISOString().slice(0, 10));
  return Math.round((Date.parse(iso.slice(0, 10)) - today) / 86_400_000);
}
const inDays = (n: number) => (n === 1 ? "tomorrow" : `in ${n} days`);

/** The license, and papers of the cars the driver drives, that run out within 30 days. */
function expiringSoon(profile: DriverProfile): string[] {
  const out: string[] = [];
  if (profile.licenseExpiresAt) {
    const n = daysUntil(profile.licenseExpiresAt);
    if (n > 0 && n <= PAPERS_WARN_DAYS) out.push(`Your driver's license expires ${inDays(n)}. Renew it and enter the new date under Profile to keep getting jobs.`);
  }
  for (const v of profile.eligibleVehicles) {
    const due = ([["registration", v.registrationExpiresAt], ["insurance", v.insuranceExpiresAt]] as const)
      .flatMap(([what, iso]) => (iso ? [{ what, n: daysUntil(iso) }] : []))
      .filter((d) => d.n > 0 && d.n <= PAPERS_WARN_DAYS)
      .sort((a, b) => a.n - b.n)[0];
    if (due) out.push(`The ${due.what} for the ${v.make} ${v.model} (${v.licensePlate}) expires ${inDays(due.n)}. Ask ${v.provider.displayName} to upload the new papers.`);
  }
  return out;
}

/** A driver's own car we can see the details of: not in another fleet, and not driven independently. */
type OwnFleetCar = Exclude<FleetDriverCar, { state: "OTHER_FLEET" | "INDEPENDENT" }>;
const seenCar = (c: FleetDriverCar | null | undefined): c is OwnFleetCar => !!c && c.state !== "OTHER_FLEET" && c.state !== "INDEPENDENT";
const OWN_CAR_ORDER: Record<OwnFleetCar["state"], number> = { READY: 0, NEEDS_PHOTO: 1, ADDED: 2 };
/** A driver's own car's status, as a fleet's pill shows it. */
const OWN_CAR_STATUS = (c: OwnFleetCar) =>
  c.state === "READY" ? "Ready to add" : c.state === "NEEDS_PHOTO" ? "Not finished" : VEHICLE_STATUS[c.vehicle!.status];
/** What the fleet does next about a driver's own car, in a few words. */
const OWN_CAR_TEXT = (c: OwnFleetCar) => {
  if (c.state === "READY") return "ready for you to add in one click";
  if (c.state === "NEEDS_PHOTO") return "the driver still has to add a photo";
  const v = c.vehicle!;
  if (v.status === "PENDING_VERIFICATION") return "in your fleet, our team is checking it";
  if (v.status === "REJECTED") return `not approved${v.statusNote ? `: ${v.statusNote}` : ""}. Fix its details`;
  return "in your fleet";
};

/** A car's photos, ready for the browser to show. */
const pictures = (photos?: CarPhoto[]) => (photos ?? []).map((p) => ({ id: p.id, src: absoluteMediaUrl(p.url)! }));

async function driver(tz: string): Promise<DashboardConfig> {
  // Expiry warnings and set-off times depend on today: render per request.
  await connection();
  const [board, active, past, profile, invitations, classes] = await Promise.all([
    api<{ canAcceptJobs: boolean; jobs: Job[]; blockers?: string[]; classes?: { id: string; name: string; seats: number }[] }>("/jobs"),
    api<Page<Booking>>("/jobs/mine", { query: { scope: "active", limit: 100 } }),
    api<Page<Booking>>("/jobs/mine", { query: { scope: "past", limit: 20 } }),
    api<DriverProfile>("/drivers/me"),
    api<DriverInvitation[]>("/drivers/me/invitations"),
    getFleet(),
  ]);
  const photos = classPhotos(classes);
  // Newer API features: the dashboard still works without them.
  const [payouts, payoutPage, earnedYear, earnedAll, history, earnedWeek, own, independent] = await Promise.all([
    api<Payouts>("/drivers/me/payouts").catch(() => null),
    api<Page<PayoutItem>>("/drivers/me/payouts/history", { query: { limit: 20 } }).catch(() => null),
    api<DriverEarnings>("/drivers/me/earnings", { query: { range: "year", tz } }).catch(() => null),
    api<DriverEarnings>("/drivers/me/earnings", { query: { range: "all", tz } }).catch(() => null),
    api<DriverHistory>("/drivers/me/history").catch(() => null),
    api<DriverEarnings>("/drivers/me/earnings", { query: { range: "week", tz } }).catch(() => null),
    api<{ car: DriverCar | null }>("/drivers/me/car").catch(() => null),
    api<OwnerOperator>("/drivers/me/independent").catch(() => null),
  ]);
  // Their own business (owner-operator) isn't a fleet they joined.
  const fleetsJoined = profile.providers.filter((p) => !p.soloDriverId);
  const ownBusiness = independent?.business?.vehicle ? independent.business : null;
  // The API names exactly what stops this driver seeing jobs; fall back to the profile check.
  const blockers = board.blockers ?? [];
  const notice = blockers.length
    ? `You can't see jobs yet. ${blockers.join(" ")}`
    : [driverNotice(profile), ...expiringSoon(profile)].filter(Boolean).join(" ") || undefined;
  const setup = driverSetup({ profile, invitations, payouts, car: own?.car ?? null, independent });
  const classNames = (board.classes ?? []).map((c) => c.name);
  const classList = classNames.length > 1 ? `${classNames.slice(0, -1).join(", ")} and ${classNames.at(-1)}` : classNames[0];

  const items: WorkItem[] = board.jobs.map((j) => ({
    id: j.id,
    title: route(j),
    // How the pay reaches the driver, in plain words.
    subtitle: j.estimatedPayCents === null ? "Your fleet sets the pay" : j.paidOnline === false ? "Your fleet pays you" : "Paid online after the ride",
    vehicle: art(j.categoryId),
    tint: CLASS_PAINT[art(j.categoryId)],
    price: (j.estimatedPayCents ?? 0) / 100,
    unit: j.estimatedPayCents === null ? "pay not set" : "est. pay",
    distance: j.distanceKm,
    meta: `${j.category.name} · ${j.provider.name}`,
    facts: [
      { icon: "clock", text: j.timing === "IMMEDIATE" ? "Pick up now" : pickupWhen(j.scheduledAt, j.pickupLat, j.pickupLng) },
      {
        icon: "route",
        text: j.tripType === "HOURLY"
          ? j.hours ? `${plural(j.hours, "hour")}, by the hour` : "By the hour"
          : `${miles(j.distanceKm)}${j.tripType === "ROUND_TRIP" ? " each way" : ""}, ${duration(j.durationMinutes)}`,
      },
      { icon: "users", text: plural(j.passengers, "rider") },
      ...(j.luggage === undefined ? [] : [{ icon: "bag" as const, text: plural(j.luggage, "bag") }]),
      // Drivers must bring these, so they see them before accepting.
      ...(seatsLabel(j) ? [{ icon: "seat" as const, text: seatsLabel(j) }] : []),
    ],
    status: "New",
    facets: { "Ride type": j.timing === "IMMEDIATE" ? "Now" : j.tripType === "ROUND_TRIP" ? "Round trip" : "Scheduled", Class: j.category.name, Company: j.provider.name },
    action: { label: "Accept", done: "Accepted", op: { kind: "job.accept", id: j.id }, ...(seatsLabel(j) && { confirm: `I'll bring and install ${seatsLabel(j)}` }) },
  }));

  const activeRow = (b: Booking): DashboardRow => {
    const underWay = UNDER_WAY.includes(b.status);
    const started = b.status === "IN_PROGRESS";
    return {
      id: b.id,
      image: bookingImage(b, photos),
      title: route(b),
      meta: `${pickupWhen(b.scheduledAt, b.pickupLat, b.pickupLng)} · ${b.vehicle ? `${b.vehicle.make} ${b.vehicle.model} ${b.vehicle.licensePlate}` : b.category.name} · ${plural(b.passengers, "rider")}${b.luggage ? ` · ${plural(b.luggage, "bag")}` : ""}${seatsLabel(b) ? ` · ${seatsLabel(b)}` : ""}${b.flightNumber ? ` · Flight ${b.flightNumber}` : ""}${b.passengerName ? ` · Passenger: ${b.passengerName}${b.passengerPhone ? `, ${formatPhone(b.passengerPhone)}` : ""}${b.customer ? `, booked by ${b.customer.name}` : ""}` : ""}${underWay ? ` · Directions to the ${started ? "drop-off" : "pickup"}` : ""}${b.notes ? ` · Note: ${b.notes}` : ""}`,
      value: driverPay(b),
      status: BOOKING_STATUS[b.status],
      buttons: driverJobButtons(b),
      actions: driverJobActions(b, tz),
      href: rideHref("driver", b.id),
    };
  };
  const pastRows = past.items.map((b) => driverPastRow(b, tz, photos));
  // Older API: no earnings figures, so count what's loaded.
  const doneLoaded = past.items.filter((b) => DONE.includes(b.status));
  const allTime = earnedAll ?? { rides: doneLoaded.length, totalCents: 0, tipCents: past.items.reduce((n, b) => n + (b.tip?.amountCents ?? 0), 0), payCents: 0 };

  const fleets = (history?.fleets.filter((f) => !f.provider.soloDriverId)) ?? fleetsJoined.map((p) => ({ id: p.id, status: "ACTIVE" as const, createdAt: "", endedAt: null, provider: { id: p.id, displayName: p.displayName, verificationStatus: p.verificationStatus } }));
  const cars = history?.cars ?? [];

  return {
    nav: DRIVER_NAV,
    workspace: {
      // The empty state already lists the blockers, so the notice would repeat them.
      noun: "jobs available", nounOne: "job available", priceLabel: "Estimated pay", closestLabel: "Shortest trip", items, notice: blockers.length ? undefined : notice,
      ...(setup && { setup }),
      filters: [{ key: "Ride type", label: "Ride type", kind: "checks" }, { key: "Class", label: "Vehicle class", kind: "checks" }, { key: "Company", label: "Fleet", kind: "checks" }],
      // Jobs go to the first driver who accepts: keep the list fresh without a reload.
      refreshEvery: board.canAcceptJobs ? 30_000 : undefined,
      empty: board.canAcceptJobs
        ? {
            title: classList ? `No open ${classList} rides right now` : "No open jobs right now",
            text: classList
              ? `You only see rides booked in the class of car you drive (${classList}) that fit its seats and bags. New ones show up here.`
              : "New rides that fit your vehicles show up here. Check back soon.",
          }
        : setup
          // The checklist above already says what's left and links to it.
          ? { title: "You can't see jobs yet", text: "Rides you can take show up here once the steps above are done." }
          : {
              title: "You can't see jobs yet",
              text: blockers.length ? blockers.map((b) => `• ${b}`).join("\n") : notice ?? "You need an approved profile and an approved vehicle.",
              href: "/dashboard/driver?view=profile", cta: "See your profile",
            },
    },
    panels: {
      mine: {
        title: "My jobs", text: `Rides you've accepted. Move each one along as you go; you can set off up to ${SET_OFF_WINDOW_HOURS} hours before pickup.`,
        stats: [{ k: String(active.items.length), v: "upcoming jobs" }, { k: String(allTime.rides), v: "completed jobs" }, { k: money(allTime.tipCents), v: "tips (all yours)" }],
        sections: [
          { title: "Upcoming and in progress", rows: active.items.map(activeRow), empty: "No accepted jobs. Pick one from Available jobs." },
          { title: "Recent jobs", rows: pastRows.slice(0, 5), empty: "Finished and cancelled jobs show here.", more: { label: "See all in Ride history", href: "/dashboard/driver?view=history" } },
        ],
      },
      history: {
        title: "Ride history", text: "Every ride you've finished or that was cancelled. Open one for its route, fare, tip and each step of the trip.",
        stats: [
          { k: String(allTime.rides), v: "completed rides" },
          { k: earnedAll ? money(earnedAll.payCents) : "—", v: "ride pay received or owed" },
          { k: money(allTime.tipCents), v: "tips" },
        ],
        sections: [{
          title: "Past rides", rows: pastRows, empty: "Your finished rides will show here.",
          list: { source: "driver.history", nextCursor: past.nextCursor, search: "Search by reference, place or fleet", filters: [PAST_STATE_FILTER], months: true },
        }],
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
            rows: profile.eligibleVehicles.map((v) => ({ id: v.id, image: coverOf(v), title: `${v.make} ${v.model}`, meta: `${v.licensePlate} · ${v.provider.soloDriverId ? "your own business" : v.provider.displayName}`, status: "Active" })),
            empty: "No approved vehicles assigned to you yet.",
          },
        ],
      },
      fleets: {
        title: "Fleets & cars", text: "Companies you drive for, your own car, and driving for yourself.",
        stats: [{ k: String(fleetsJoined.length), v: "fleets joined" }, { k: String(invitations.length), v: "pending invitations" }, { k: String(cars.length || profile.eligibleVehicles.length), v: "cars driven" }],
        // Not in a fleet yet: joining one comes first. Then their own car.
        forms: (() => {
          // Drive for yourself: not while suspended, and not before the API has it.
          const solo = independent && profile.verificationStatus !== "SUSPENDED"
            ? [{ type: "independent" as const, data: independent, photos: pictures(ownBusiness?.vehicle?.photos), payouts: payouts?.account ?? null }]
            : [];
          // A car in their own business is shown in the business card.
          const ownCar = own && !ownBusiness ? [{
            type: "own-car" as const, car: own.car,
            // Once a fleet adds the car, its photos move to the fleet's car.
            photos: pictures(own.car?.vehicle ? own.car.vehicle.photos : own.car?.photos),
            fleets: fleetsJoined.map((p) => p.displayName), driverApproved: profile.verificationStatus === "APPROVED",
            applying: independent?.status === "PENDING" || independent?.status === "REJECTED",
          }] : [];
          const code = { type: "invite-code" as const };
          // An owner-operator's business comes first; otherwise joining a fleet does.
          return ownBusiness ? [...solo, code] : fleetsJoined.length ? [...ownCar, ...solo, code] : [code, ...ownCar, ...solo];
        })(),
        sections: [
          {
            title: "Your fleets",
            rows: fleets.map((f) => ({
              id: f.id, title: f.provider.displayName,
              meta: f.createdAt ? `Joined ${day(f.createdAt)}${f.endedAt ? ` · left ${day(f.endedAt)}` : ""}` : "Fleet partner",
              status: f.status === "ENDED" ? "Left" : VERIFICATION[f.provider.verificationStatus],
            })),
            empty: "You haven't joined a fleet yet.",
          },
          { title: "Invitations", rows: invitations.map((i) => ({ id: i.id, title: i.provider.displayName, meta: `Expires ${when(i.expiresAt, tz)}. Ask them for the code.`, status: "Pending" })), empty: "No pending invitations for your email." },
          ...(history ? [{
            title: "Cars you've driven",
            rows: cars.map((c) => ({
              id: c.id, image: coverOf(c.vehicle) ?? photos.get(c.vehicle.categoryId)?.src,
              title: `${carName(c.vehicle)} · ${c.vehicle.licensePlate}`,
              meta: `${c.vehicle.provider.displayName} · ${day(c.startsAt)} to ${c.endedAt ? day(c.endedAt) : "now"} · ${plural(c.completedRides, "completed ride")}`,
              status: c.status === "ACTIVE" ? "Active" : "Ended",
            })),
            empty: "No cars assigned to you yet.",
          }] : []),
        ],
      },
      payouts: payoutsPanel(payouts, "driver", {
        page: payoutPage,
        earnings: earnedYear,
        none: !!earnedAll && earnedAll.payCents + earnedAll.tipCents === 0,
        breakdown: earnedWeek ? [{
          title: "Last 7 days",
          rows: [{
            id: "week",
            title: earnedWeek.rides ? plural(earnedWeek.rides, "completed ride") : "No completed rides",
            meta: `${money(earnedWeek.payCents)} ride pay · ${money(earnedWeek.tipCents)} in tips`,
            value: money(earnedWeek.payCents + earnedWeek.tipCents),
          }],
        }] : null,
      }),
    },
  };
}

// ── Admin menu ──

/** The admin's dashboard menu; also used by pages outside the tabs, like a ride's page. */
export const ADMIN_NAV: DashboardConfig["nav"] = [
  { id: "overview", label: "Overview", icon: "overview", tab: true },
  { id: "queue", label: "Bookings", icon: "list", tab: true },
  { id: "verification", label: "Verification", short: "Verify", icon: "shield", tab: true },
  { id: "people", label: "Drivers & fleets", short: "People", icon: "users", tab: true },
  { id: "riders", label: "Riders", icon: "user" },
  { id: "vehicles", label: "Vehicles", icon: "car" },
  { id: "payouts", label: "Payouts", icon: "wallet" },
  { id: "safety", label: "Safety reports", short: "Safety", icon: "flag" },
  { id: "settings", label: "Settings", icon: "card" },
  { id: "pricing", label: "Vehicle classes", short: "Classes", icon: "car" },
  { id: "fixed", label: "Fixed prices", short: "Fixed", icon: "plane" },
  { id: "site", label: "Site content", icon: "text" },
  { id: "audit", label: "Audit log", icon: "scroll" },
];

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
  { id: "papers", label: "Papers", icon: "file", tab: true },
  { id: "drivers", label: "Drivers", icon: "users", tab: true },
  { id: "bookings", label: "Bookings", icon: "calendar", tab: true },
  { id: "company", label: "Company", icon: "building" },
  { id: "payouts", label: "Earnings & payouts", short: "Earnings", icon: "wallet" },
  { id: "add-vehicle", label: "Add vehicle", icon: "plus", hidden: true, parent: "fleet" },
  { id: "assignments", label: "Assignments", icon: "list", hidden: true, parent: "drivers" },
  { id: "open-jobs", label: "Open rides", icon: "briefcase", hidden: true, parent: "bookings" },
];

const TRIP_NAME: Record<OpenJob["tripType"], string> = { ONE_WAY: "One way", ROUND_TRIP: "Round trip", HOURLY: "By the hour" };

/** An open ride for the fleet's "Open rides" list, its time on the pickup's clock. */
function openJobItem(j: OpenJob): OpenJobItem {
  const length = j.tripType === "HOURLY"
    ? `${plural(j.hours ?? 0, "hour")}`
    : `${Number(j.distanceMiles).toFixed(1)} mi${j.tripType === "ROUND_TRIP" ? " each way" : ""}`;
  return {
    id: j.id, reference: j.reference,
    when: j.timing === "IMMEDIATE" ? `Now · booked ${pickupWhen(j.createdAt, j.pickupLat, j.pickupLng)}` : pickupWhen(j.scheduledAt, j.pickupLat, j.pickupLng),
    pickup: j.pickupAddress, dropoff: j.dropoffAddress || "No set drop-off (by the hour)",
    meta: `${j.category.name} · ${TRIP_NAME[j.tripType]}, ${length} · ${plural(j.passengers, "passenger")}, ${plural(j.luggage, "bag")}${seatsLabel(j) ? ` · ${seatsLabel(j)}` : ""}`,
    share: money(j.fleetShareCents),
    candidates: j.candidates,
    ...(seatsLabel(j) && { seats: seatsLabel(j) }),
  };
}

/** This month and the 11 before it, newest first, as "YYYY-MM" and "December 2026", on the viewer's calendar. */
function statementMonths(tz: string) {
  const [y, m] = new Date().toLocaleDateString("en-CA", { timeZone: tz }).split("-").map(Number);
  return Array.from({ length: 12 }, (_, i) => {
    const d = new Date(Date.UTC(y, m - 1 - i, 15));
    return {
      value: `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`,
      label: d.toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" }),
    };
  });
}

/** How long a ride keeps its driver busy, in minutes. */
const busyMinutes = (b: Booking) => (b.tripType === "HOURLY" ? (b.hours ?? 1) * 60 : b.durationMinutes * (b.tripType === "ROUND_TRIP" ? 2 : 1));

/** The fleet's rides for the next 7 days, by day on the pickup's clock, with rides one driver can't make both of. */
function weekSchedule(upcoming: Booking[]): ScheduleDay[] {
  const now = Date.now();
  const soon = upcoming
    .filter((b) => b.status !== "CANCELLED" && Date.parse(b.scheduledAt) < now + 7 * 24 * 60 * 60_000)
    .sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt));
  const span = (b: Booking) => [Date.parse(b.scheduledAt), Date.parse(b.scheduledAt) + busyMinutes(b) * 60_000] as const;
  const clashOf = (b: Booking) => {
    if (!b.driver) return undefined;
    const [s, e] = span(b);
    const other = soon.find((o) => o.id !== b.id && o.driver?.id === b.driver?.id && span(o)[0] < e && s < span(o)[1]);
    return other ? `Overlaps ${other.reference}` : undefined;
  };
  const days = new Map<string, ScheduleDay>();
  for (const b of soon) {
    const zone = pickupZone(b.pickupLat, b.pickupLng);
    const d = new Date(b.scheduledAt);
    const key = d.toLocaleDateString("en-CA", { timeZone: zone });
    if (!days.has(key)) days.set(key, { label: d.toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric", timeZone: zone }), rides: [] });
    days.get(key)!.rides.push({
      id: b.id,
      time: d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: zone }),
      route: route(b),
      driver: b.driver?.user.name ?? null,
      car: b.vehicle ? `${b.vehicle.make} ${b.vehicle.model} · ${b.vehicle.licensePlate}` : b.category.name,
      href: rideHref("provider", b.id),
      clash: clashOf(b),
    });
  }
  return [...days.values()];
}

async function provider(tz: string): Promise<DashboardConfig> {
  const [company, vehicles, drivers, invitations, assignments, pay, bookings, categories] = await Promise.all([
    api<Provider>("/providers/me"),
    api<Vehicle[]>("/providers/me/vehicles"),
    api<ProviderDriver[]>("/providers/me/drivers"),
    api<Invitation[]>("/providers/me/invitations"),
    api<Assignment[]>("/providers/me/assignments"),
    api<Compensation[]>("/providers/me/compensation"),
    api<Page<Booking>>("/providers/me/bookings", { query: { limit: 20 } }),
    api<Category[]>("/vehicle-categories", { auth: false }),
  ]);
  // Newer API features: the dashboard still works without them.
  const [payouts, upcomingPage, payoutPage, earnedYear, earnedAll, history] = await Promise.all([
    api<Payouts>("/providers/me/payouts").catch(() => null),
    api<Page<Booking>>("/providers/me/bookings", { query: { state: "upcoming", limit: 100 } }).catch(() => null),
    api<Page<PayoutItem>>("/providers/me/payouts/history", { query: { limit: 20 } }).catch(() => null),
    api<FleetEarnings>("/providers/me/earnings", { query: { range: "year", tz } }).catch(() => null),
    api<FleetEarnings>("/providers/me/earnings", { query: { range: "all", tz } }).catch(() => null),
    api<FleetHistory>("/providers/me/history").catch(() => null),
  ]);
  // The company's TCP permit, newest first (the API lists the documents on file).
  const permitDoc = company.isPlatform ? null : await api<OnboardingDocument[]>("/providers/me/documents")
    .then((docs) => docs.find((d) => d.type === "TCP_PERMIT") ?? null).catch(() => null);
  const permitMissing = !!company.tcpPermitRequired && (!company.tcpPermitNumber || !permitDoc || (!!permitDoc.expiresAt && permitDoc.expiresAt.slice(0, 10) <= new Date().toISOString().slice(0, 10)));
  const permitNotice = permitMissing ? "Rezerve requires a TCP permit: your cars can't take rides until it's on file and in date. Add it under Company in the menu." : undefined;
  // Our drivers' own cars, whatever they stand at: the ones to add first.
  const ownCars = drivers
    .flatMap((driver) => (seenCar(driver.ownCar) ? [{ driver, car: driver.ownCar }] : []))
    .sort((a, b) => OWN_CAR_ORDER[a.car.state] - OWN_CAR_ORDER[b.car.state]);
  const [openJobs, driverCars] = await Promise.all([
    api<OpenJob[]>("/providers/me/open-jobs").catch(() => [] as OpenJob[]).then((jobs) => jobs.map(openJobItem)),
    // Our drivers' own cars, waiting for us to add them (an older API has none).
    api<DriverCarOffer[]>("/providers/me/driver-cars").catch(() => [] as DriverCarOffer[]),
  ]);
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
  // No pay rule: drivers see "pay not set" on every job and get nothing for their rides.
  const payNotSet = !company.isPlatform && !pay.some((c) => c.driverId === null);
  const payNotice = payNotSet
    ? "Set your drivers' pay under Company in the menu. Until you do, drivers see \"pay not set\" on your jobs and get $0 for the rides they drive."
    : undefined;
  const notice = [providerNotice(company), permitNotice, payNotice, papersNotice].filter(Boolean).join(" ") || undefined;
  const setup = fleetSetup({ company, vehicles, drivers, invitations, assignments, pay, payouts });
  // The checklist already asks for driver pay on the Fleet page.
  const fleetNotice = (setup ? [providerNotice(company), permitNotice, papersNotice] : [providerNotice(company), permitNotice, payNotice, papersNotice]).filter(Boolean).join(" ") || undefined;
  const dueOf = new Map(papers.map((p) => [p.id, p.due]));
  const driverName = new Map(drivers.map((d) => [d.id, d.user.name]));
  const upcoming = upcomingPage?.items ?? bookings.items.filter((b) => LIVE.includes(b.status));
  // All-time fares per car; an older API only gives the latest rides.
  const earned = new Map<string, number>((earnedAll?.byVehicle ?? []).map((v) => [v.id, v.cents]));
  if (!earnedAll) for (const b of bookings.items) if (b.vehicle && DONE.includes(b.status)) earned.set(b.vehicle.id, (earned.get(b.vehicle.id) ?? 0) + fareOf(b));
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
      meta: `${v.licensePlate} · ${v.category?.name ?? v.categoryId}${v.driverCar ? ` · ${v.driverCar.driver.user.name}'s own car` : ""}${dueOf.get(v.id) ? ` · ${dueOf.get(v.id)!.label}` : ""}`,
      status: VEHICLE_STATUS[v.status],
      facets: { Status: VEHICLE_STATUS[v.status], Class: v.category?.name ?? v.categoryId, Owner: v.driverCar ? "Driver's own car" : "Fleet car" },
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
  const all = (label: string, items: { id: string; name: string }[]): ListFilter["options"] => [{ value: "", label }, ...items.map((i) => ({ value: i.id, label: i.name }))];
  const rideFilters: ListFilter[] = [
    STATE_FILTER,
    { key: "driverId", label: "Driver", options: all("Any driver", drivers.map((d) => ({ id: d.id, name: d.user.name }))) },
    { key: "vehicleId", label: "Vehicle", options: all("Any vehicle", vehicles.map((v) => ({ id: v.id, name: `${v.make} ${v.model} · ${v.licensePlate}` }))) },
  ];

  return {
    nav: PROVIDER_NAV,
    workspace: {
      noun: "vehicles in your fleet", nounOne: "vehicle in your fleet", priceLabel: "Completed fares", closestLabel: "Top earners", items, notice: fleetNotice, ...(setup && { setup }),
      noPriceRange: true,
      action: { label: "Add vehicle", href: "/dashboard/provider?view=add-vehicle" },
      todo: [
        { count: driverCars.length, label: driverCars.length === 1 ? "car from your drivers to add" : "cars from your drivers to add", href: "/dashboard/provider?view=add-vehicle" },
        { count: openJobs.length, label: openJobs.length === 1 ? "open ride your drivers can take" : "open rides your drivers can take", href: "/dashboard/provider?view=open-jobs" },
        { count: papers.filter((p) => p.due?.expired).length, label: "with expired papers", href: "/dashboard/provider?view=papers", tone: "danger" as const },
        { count: papers.filter((p) => p.due && !p.due.expired).length, label: `with papers due in ${PAPERS_WARN_DAYS} days`, href: "/dashboard/provider?view=papers" },
        { count: vehicles.filter((v) => v.status === "PENDING_VERIFICATION").length, label: "in review", href: `/dashboard/provider?status=${encodeURIComponent(VEHICLE_STATUS.PENDING_VERIFICATION)}` },
        { count: assignable.filter((v) => !(v.assignments ?? []).length).length, label: "without a driver", href: "/dashboard/provider?view=assignments" },
      ].filter((t) => t.count > 0),
      filters: [{ key: "Status", label: "Status", kind: "checks" }, { key: "Class", label: "Vehicle class", kind: "checks" }],
      empty: { title: "No vehicles yet", text: "Add your first vehicle with its registration and insurance details. We review each one before it can take rides.", href: "/dashboard/provider?view=add-vehicle", cta: "Add a vehicle" },
    },
    panels: {
      "add-vehicle": {
        title: "Add a vehicle", text: "Every vehicle is reviewed before it can take rides. Keep registration and insurance current; expired papers stop the vehicle automatically.", notice,
        stats: [{ k: String(vehicles.length), v: "vehicles" }, { k: String(vehicles.filter((v) => v.status === "PENDING_VERIFICATION").length), v: "in review" }, { k: String(vehicles.filter((v) => IN_SERVICE.includes(v.status)).length), v: "in service" }],
        forms: [
          ...(driverCars.length ? [{ type: "driver-cars" as const, cars: driverCars.map((c) => ({ ...c, pictures: pictures(c.photos) })), categories: categories.map((c) => ({ id: c.id, name: c.name, passengers: c.passengers })) }] : []),
          { type: "vehicle", categories: categories.map((c) => ({ id: c.id, name: c.name, passengers: c.passengers })) },
        ],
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
        title: "Drivers", text: "Drivers who work with your company, and invitations you've sent. Open a driver's rides under Bookings.", notice: payNotice,
        action: { label: "Assign cars", href: "/dashboard/provider?view=assignments" },
        stats: [{ k: String(drivers.length), v: "drivers" }, { k: String(drivers.filter((d) => d.verificationStatus === "APPROVED").length), v: "approved" }, { k: String(invitations.filter((i) => i.status === "PENDING").length), v: "invitations pending" }],
        forms: [{ type: "invite" }],
        sections: [
          {
            title: "Your drivers",
            rows: drivers.map((d) => {
              const totals = earnedAll?.byDriver.find((x) => x.id === d.id);
              return {
                id: d.id, title: d.user.name, href: `/dashboard/provider?view=bookings&driverId=${d.id}`,
                meta: `${d.user.email} · ${plural(d.assignments.length, "vehicle")}${seenCar(d.ownCar) ? ` · own car: ${d.ownCar.make} ${d.ownCar.model} (${OWN_CAR_STATUS(d.ownCar)})` : ""}${totals ? ` · ${plural(totals.rides, "completed ride")}` : ""}${d.licenseExpiresAt ? ` · license expires ${day(d.licenseExpiresAt)}` : ""}`,
                value: totals ? money(totals.cents) : undefined,
                status: VERIFICATION[d.verificationStatus],
              };
            }),
            empty: "No drivers yet. Invite one by email.",
          },
          ...(ownCars.length ? [{
            title: "Drivers' own cars",
            rows: ownCars.map(({ driver: d, car: c }) => {
              const shown = c.vehicle?.photos?.length ? c.vehicle.photos : c.photos;
              return {
                id: c.id,
                title: `${c.year} ${c.make} ${c.model}`,
                meta: `${d.user.name} · ${c.licensePlate} (${c.registrationState}) · ${OWN_CAR_TEXT(c)}`,
                image: pictures(shown)[0]?.src,
                status: OWN_CAR_STATUS(c),
                href: c.vehicle ? `/dashboard/provider/vehicles/${c.vehicle.id}` : c.state === "READY" ? "/dashboard/provider?view=add-vehicle" : undefined,
              };
            }),
          }] : []),
          ...(history?.formerDrivers.length ? [{
            title: "Former drivers",
            rows: history.formerDrivers.map((f) => ({ id: f.id, title: f.driver.user.name, href: `/dashboard/provider?view=bookings&driverId=${f.driver.id}`, meta: `${f.driver.user.email} · joined ${day(f.createdAt)}${f.endedAt ? ` · left ${day(f.endedAt)}` : ""}`, status: "Left" })),
          }] : []),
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
        title: "Assignments", text: "Which driver may drive which vehicle. A driver sees jobs for the classes of the vehicles assigned to them. Back to Drivers in the menu.",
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
        }, ...(history ? [{
          title: "Past assignments",
          rows: history.pastAssignments.map((a) => ({ id: a.id, title: a.driver.user.name, meta: `${carName(a.vehicle)} · ${a.vehicle.licensePlate} · ${day(a.startsAt)} to ${a.endedAt ? day(a.endedAt) : "—"}`, status: "Ended" })),
          empty: "Assignments you end show here.",
        }] : [])],
      },
      "open-jobs": {
        title: "Open rides", text: "Rides waiting for a driver that your drivers and cars fit. Give one to a driver; they and the rider are emailed. Back to Bookings in the menu.",
        stats: [
          { k: String(openJobs.length), v: openJobs.length === 1 ? "open ride" : "open rides" },
          { k: String(upcoming.length), v: "upcoming for your fleet" },
        ],
        forms: [{ type: "open-jobs", jobs: openJobs }],
        sections: [],
      },
      bookings: {
        title: "Bookings", text: "Who's driving this week, and every ride your drivers have taken. Open one for the route, the car, the fare and each step of the trip, or to change its driver.",
        action: { label: openJobs.length ? `Open rides (${openJobs.length})` : "Open rides", href: "/dashboard/provider?view=open-jobs" },
        forms: [{ type: "schedule", days: weekSchedule(upcoming) }],
        stats: [
          { k: String(upcoming.length), v: "upcoming" },
          { k: String(earnedAll?.rides ?? bookings.items.filter((b) => DONE.includes(b.status)).length), v: "completed rides" },
          { k: money(earnedAll?.totalCents ?? 0), v: "completed fares, all time" },
        ],
        sections: [
          { title: "Upcoming and in progress", rows: [...upcoming].sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt)).map((b) => fleetBookingRow(b, tz, photos)), empty: "No upcoming rides." },
          {
            title: "All rides", rows: bookings.items.map((b) => fleetBookingRow(b, tz, photos)), empty: "No rides yet.",
            list: { source: "provider.bookings", nextCursor: bookings.nextCursor, search: "Search by reference, rider, driver or place", filters: rideFilters, months: true },
          },
        ],
      },
      company: {
        title: company.displayName, text: "Your company profile and driver pay.", notice,
        stats: [{ k: VERIFICATION[company.verificationStatus], v: "verification" }, { k: percent === null ? "Not set" : `${percent}%`, v: payouts?.payDriversOnline === false ? "driver pay (you pay drivers)" : "default driver pay" }, { k: String(vehicles.length), v: "vehicles" }],
        // Driver pay comes first while it isn't set, not below the long registration form.
        forms: ((forms) => payNotSet ? forms.reverse() : forms)([
          {
            type: "company" as const, status: company.verificationStatus,
            values: {
              displayName: company.displayName, legalName: company.legalName ?? "", ein: company.ein ?? "", addressLine: company.addressLine ?? "",
              city: company.city ?? "", state: company.state ?? "", postalCode: company.postalCode ?? "", phone: company.phone ?? "",
            },
          },
          ...(company.isPlatform ? [] : [{ type: "fleet-permit" as const, required: !!company.tcpPermitRequired, number: company.tcpPermitNumber ?? "", document: permitDoc, status: company.verificationStatus }]),
          { type: "compensation" as const, percent, online: payouts && !payouts.platformFleet ? payouts.payDriversOnline : null },
        ]),
        sections: [{
          title: "Vehicle registration and insurance",
          rows: [{
            id: "papers", href: "/dashboard/provider?view=papers", title: "Update vehicle papers",
            meta: `${papers.filter((p) => p.due?.expired).length} expired · ${papers.filter((p) => p.due && !p.due.expired).length} due within ${PAPERS_WARN_DAYS} days`,
            status: papers.some((p) => p.due?.expired) ? "Expired" : undefined,
          }],
        }],
      },
      payouts: payoutsPanel(payouts, "provider", {
        page: payoutPage, earnings: earnedYear,
        breakdown: [{
          title: "Monthly statements",
          rows: statementMonths(tz).map((m) => ({
            id: m.value, title: m.label, meta: "Every completed ride: fare, Rezerve's commission, your share, driver pay and tips",
            buttons: [
              { label: "CSV", href: `/dashboard/provider/statement?month=${m.value}&format=csv`, icon: "download" as const },
              { label: "PDF", href: `/dashboard/provider/statement?month=${m.value}&format=pdf`, icon: "download" as const },
            ],
          })),
        }, ...(earnedYear ? [
          {
            title: "By driver (last 12 months)",
            rows: earnedYear.byDriver.map((d) => ({ id: d.id, title: d.name, meta: plural(d.rides, "completed ride"), value: money(d.cents), href: `/dashboard/provider?view=bookings&driverId=${d.id}` })),
            empty: "No completed rides in the last 12 months.",
          },
          {
            title: "By vehicle (last 12 months)",
            rows: earnedYear.byVehicle.map((v) => ({ id: v.id, title: v.name, meta: plural(v.rides, "completed ride"), value: money(v.cents), href: `/dashboard/provider/vehicles/${v.id}` })),
            empty: "No completed rides in the last 12 months.",
          },
        ] : [])],
      }),
    },
  };
}

/**
 * Riders pay Rezerve when they book. When a ride is done the fleet's share (fare minus commission) is
 * split: the driver's percentage to the driver's Stripe (unless the fleet pays
 * drivers itself), the rest to the fleet's. Tips go to the driver in full.
 */
function payoutsPanel(
  p: Payouts | null,
  role: PayoutRole,
  extra: {
    page: Page<PayoutItem> | null;
    earnings: (Revenue & { tipCents?: number }) | null;
    breakdown?: DashboardSection[] | null;
    /** Nothing earned yet, ever: a plain note instead of an empty chart. */
    none?: boolean;
  },
): PanelData {
  const state: StripeConnectState = !p ? "off" : p.platformFleet ? "platform" : !p.connected ? "off" : p.account;
  const fleet = role === "provider";
  const { page, earnings } = extra;
  // An older API has no paged history: show the latest payouts from the summary.
  const rows = (page?.items ?? p?.items ?? []).map((i) => payoutRow(i, role));
  return {
    title: "Earnings & payouts",
    text: fleet
      ? p?.payDriversOnline === false
        ? "Riders pay Rezerve when they book. When a ride is completed, your company's share of the fare (after Rezerve's commission) is sent to your Stripe account, and Stripe pays it out to your bank. You pay your drivers yourself; tips go straight to them."
        : "Riders pay Rezerve when they book. When a ride is completed, your company's share of the fare (after Rezerve's commission) is split: your driver's percentage goes to their Stripe account and the rest to yours. Tips go straight to the driver."
      : "Your pay for each ride and every tip are sent to your Stripe account, and Stripe pays them out to your bank. Tips are all yours: the fleet and Rezerve take none of them.",
    stats: [
      earnings ? revenueStat(earnings, role) : { k: "—", v: fleet ? "completed fares" : "earned" },
      { k: money(p?.owedCents ?? 0), v: "waiting to be sent" },
      { k: money(p?.paidCents ?? 0), v: "sent to Stripe" },
    ],
    notice: extra.none ? "No earnings yet. Your pay and tips show here after your first completed ride." : undefined,
    chart: earnings && !extra.none ? revenueChart(earnings, role) : undefined,
    forms: [{ type: "stripe-connect", role, state, owedCents: p?.owedCents ?? 0 }],
    sections: [
      ...(extra.breakdown ?? []),
      {
        title: "Payout history",
        rows,
        empty: fleet ? "Payouts appear here as your rides are completed." : "Your ride pay and tips appear here as rides are completed.",
        list: page ? { source: fleet ? "provider.payouts" : "driver.payouts", nextCursor: page.nextCursor, filters: fleet ? [PAYOUT_FILTERS[0]] : PAYOUT_FILTERS, months: true } : undefined,
      },
    ],
  };
}

async function admin(tz: string): Promise<DashboardConfig> {
  const [bookings, pendingDrivers, pendingProviders, pendingVehicles, drivers, providers, vehicles, audit, categories] = await Promise.all([
    api<Page<Booking>>("/admin/bookings", { query: { limit: 100 } }),
    api<Page<AdminDriver>>("/admin/drivers", { query: { status: "PENDING", limit: 20 } }),
    api<Page<AdminProvider>>("/admin/providers", { query: { status: "PENDING", limit: 20 } }),
    api<Page<Vehicle>>("/admin/vehicles", { query: { status: "PENDING_VERIFICATION", limit: 20 } }),
    api<Page<AdminDriver>>("/admin/drivers", { query: { limit: 20 } }),
    api<Page<AdminProvider>>("/admin/providers", { query: { limit: 20 } }),
    // Also the fleets' cars for their photos and details panels.
    api<Page<Vehicle>>("/admin/vehicles", { query: { limit: 100 } }),
    api<Page<AuditEntry>>("/admin/audit-logs", { query: { limit: 20 } }),
    api<Category[]>("/admin/vehicle-categories"),
  ]);
  // Newer API features: the dashboard still works without them.
  const [paymentSettings, siteContent, payoutTotals, revenue, stats, payoutPage, fixedRoutes, hourly, childSeats, pickups, fleetRules] = await Promise.all([
    api<PaymentSettings>("/admin/settings").catch(() => null),
    api<{ trustFacts: string[]; accentColor?: string | null; updatedAt: string | null }>("/admin/site-content").catch(() => null),
    api<PayoutTotals>("/admin/payouts").catch(() => null),
    api<Revenue>("/admin/revenue", { query: { range: "year", tz } }).catch(() => null),
    api<AdminStats>("/admin/stats").catch(() => null),
    api<Page<PayoutItem>>("/admin/payouts/list", { query: { limit: 20 } }).catch(() => null),
    api<AdminFixedRoute[]>("/admin/fixed-routes").catch(() => null),
    api<{ enabled: boolean; minHours: number; maxHours: number }>("/admin/hourly-settings").catch(() => null),
    api<{ feeCents: number }>("/admin/child-seat-settings").catch(() => null),
    api<{ airportWaitMinutes: number; standardWaitMinutes: number; airportNotes: Record<string, string> }>("/admin/pickup-settings").catch(() => null),
    api<{ fleetTcpRequired: boolean }>("/admin/fleet-rules").catch(() => null),
  ]);
  const customers = await api<Page<AdminCustomer>>("/admin/customers", { query: { limit: 20 } }).catch(() => null);
  // Problem reports from riders and drivers (newer API): unresolved ones first.
  const safetyReports = await api<Page<AdminSafetyReport>>("/admin/safety-reports", { query: { limit: 100 } }).catch(() => null);
  // Owner-operators (newer API): drivers who drive their own car without a fleet.
  const ownerOperators = await api<OwnerOperator[]>("/admin/owner-operators").catch(() => null);
  // The Bookings page: its first view, the tab counts, and every fleet and driver to filter by.
  const [firstBookings, bookingCounts, fleetList, driverList] = await Promise.all([
    api<Page<Booking>>("/admin/bookings", { query: { ...listQuery(EMPTY_QUERY), limit: 50 } }).catch(() => null),
    api<BookingCounts>("/admin/bookings/counts").catch(() => null),
    api<Page<AdminProvider>>("/admin/providers", { query: { limit: 100 } }).catch(() => null),
    api<Page<AdminDriver>>("/admin/drivers", { query: { limit: 100 } }).catch(() => null),
  ]);

  const photos = classPhotos(categories.map(toVehicleCategory));
  const build = adminRows({ tz, photos, vehicles: vehicles.items });
  /** The first page of a list we already loaded more of. */
  const firstPage = <T extends { id: string }>(page: Page<T>) =>
    ({ items: page.items.slice(0, 20), nextCursor: page.items.length > 20 ? page.items[19].id : page.nextCursor });
  const vehiclePage = firstPage(vehicles);

  const items: WorkItem[] = bookings.items.map((b) => adminBookingItem(b, tz, photos));

  // Live counts from the API; an older API only has the latest 100 bookings to count.
  const count = (s: BookingStatus[]) => stats ? s.reduce((n, x) => n + (stats.bookings[x] ?? 0), 0) : bookings.items.filter((b) => s.includes(b.status)).length;
  const pending = stats?.pending ?? { drivers: pendingDrivers.items.length, providers: pendingProviders.items.length, vehicles: pendingVehicles.items.length };
  const pendingCount = pending.drivers + pending.providers + pending.vehicles + (pending.ownerOperators ?? 0);
  const done = bookings.items.filter((b) => DONE.includes(b.status));

  const verificationFilter: ListFilter = {
    key: "status", label: "Status",
    options: [{ value: "", label: "Any status" }, ...(["PENDING", "APPROVED", "REJECTED", "SUSPENDED"] as const).map((v) => ({ value: v, label: VERIFICATION[v] }))],
  };
  const fleetOptions = [{ value: "", label: "Any fleet" }, ...providers.items.map((p) => ({ value: p.id, label: p.displayName }))];

  return {
    // An older API has no fixed prices.
    nav: ADMIN_NAV.filter((n) => (n.id !== "fixed" || fixedRoutes) && (n.id !== "riders" || customers) && (n.id !== "safety" || safetyReports)),
    workspaceView: "queue",
    workspace: {
      // An API without tabs and counts keeps the older list below.
      ...(firstBookings && bookingCounts ? {
        adminBookings: {
          items: firstBookings.items.map((b) => adminBookingItem(b, tz, photos)),
          nextCursor: firstBookings.nextCursor,
          counts: bookingCounts,
          classes: categories.filter((c) => c.active).map((c) => ({ value: c.id, label: c.name })),
          fleets: (fleetList?.items ?? providers.items).map((p) => ({ value: p.id, label: p.displayName })).sort((a, b) => a.label.localeCompare(b.label)),
          drivers: (driverList?.items ?? drivers.items).map((d) => ({ value: d.id, label: d.user.name })).sort((a, b) => a.label.localeCompare(b.label)),
        },
      } : {}),
      noun: "recent bookings", nounOne: "recent booking", priceLabel: "Fare", closestLabel: "Highest fare", items,
      layout: "table", noPriceRange: true,
      filters: [{ key: "Status", label: "Status", kind: "checks" }, { key: "Class", label: "Vehicle class", kind: "checks" }],
      empty: { title: "No bookings yet", text: "Bookings appear here as riders make them." },
      server: { nextCursor: bookings.nextCursor, search: "Search by reference, rider, driver, fleet or place" },
      // Rides about to start with nobody to drive them: first thing an admin sees.
      ...(stats?.urgent ? { todo: [{ count: stats.urgent, label: `${stats.urgent === 1 ? "ride starts" : "rides start"} soon with no driver`, href: "/dashboard/admin?view=queue&urgent=1", tone: "danger" as const }] } : {}),
    },
    panels: {
      overview: {
        title: "Platform overview",
        text: stats ? "How the marketplace is running, counted across every ride." : "How the marketplace is running, from the latest 100 bookings.",
        stats: [
          { k: String(count(LIVE)), v: "upcoming or live rides" },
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
            ...(stats?.urgent !== undefined ? [{
              id: "urgent", title: "Starting soon with no driver",
              meta: stats.urgent ? `Pickup within ${minutes(stats.urgentWindowMinutes ?? 120)}. Assign a driver or cancel and refund.` : `Nothing starts in the next ${minutes(stats.urgentWindowMinutes ?? 120)} without a driver.`,
              value: String(stats.urgent), status: stats.urgent ? "Urgent" : undefined, urgent: stats.urgent > 0,
              href: "/dashboard/admin?view=queue&urgent=1",
            }] : []),
            { id: "searching", title: "Rides without a driver", meta: "Still looking for a driver", value: String(count(["SEARCHING"])), status: count(["SEARCHING"]) ? "Review" : undefined, href: "/dashboard/admin?view=queue&tab=needs-driver" },
            ...(bookingCounts?.overdue !== undefined ? [{ id: "overdue", title: "Rides that never started", meta: "Pickup passed over 30 minutes ago and the driver hasn't started the trip. Check with them, then complete or cancel the ride.", value: String(bookingCounts.overdue), status: bookingCounts.overdue ? "Review" : undefined, href: "/dashboard/admin?view=queue&tab=overdue" }] : []),
            { id: "verify", title: "Verification queue", meta: `${plural(pending.drivers, "driver")}, ${plural(pending.providers, "fleet")}, ${plural(pending.vehicles, "vehicle")}${pending.ownerOperators ? ` and ${plural(pending.ownerOperators, "owner-operator")}` : ""}`, value: String(pendingCount), status: pendingCount ? "Review" : undefined, href: "/dashboard/admin?view=verification" },
            ...(stats ? [{
              id: "disputed", title: "Disputed rides",
              meta: stats.disputes
                ? `${stats.disputes.open ? `${plural(stats.disputes.open, "chargeback")} to answer in Stripe before the deadline. Their payouts are on hold.` : "No open chargebacks."}${stats.disputes.recoveryFailed ? ` ${plural(stats.disputes.recoveryFailed, "lost chargeback")} still to take back from fleets (retried hourly).` : ""}`
                : "Riders disputed the charge",
              value: String(stats.disputes ? stats.disputes.open : count(["DISPUTED"])),
              status: (stats.disputes ? stats.disputes.open + stats.disputes.recoveryFailed : count(["DISPUTED"])) ? "Review" : undefined,
              urgent: !!stats.disputes?.open,
              href: "/dashboard/admin?view=queue&tab=all&payment=disputed",
            }] : []),
            ...(stats?.safety ? [{
              id: "safety", title: "Problem reports",
              meta: stats.safety.open
                ? `${plural(stats.safety.open, "report")} from riders and drivers to look into${stats.safety.urgent ? `, ${stats.safety.urgent} urgent` : ""}.`
                : "No open reports from riders or drivers.",
              value: String(stats.safety.open),
              status: stats.safety.open ? "Review" : undefined,
              urgent: !!stats.safety.urgent,
              href: "/dashboard/admin?view=safety",
            }] : []),
          ],
        }, {
          title: "Fleet payouts",
          rows: [
            { id: "held", title: "Held for fleets and drivers", meta: "Their share of completed rides, waiting for them to connect Stripe (or for a retry)", value: money(payoutTotals?.heldCents ?? 0), status: payoutTotals?.heldCents ? "Waiting" : undefined, href: "/dashboard/admin?view=payouts" },
            { id: "paid", title: "Sent to fleets and drivers", meta: "Transferred to their Stripe accounts", value: money(payoutTotals?.paidCents ?? 0), href: "/dashboard/admin?view=payouts" },
          ],
        }],
      },
      verification: {
        title: "Verification", text: "Applications waiting for a decision. Approving checks the required details and expiry dates; every decision is audited.",
        stats: [{ k: String(pending.drivers), v: "drivers" }, { k: String(pending.providers), v: "fleets" }, { k: String(pending.vehicles), v: "vehicles" }],
        ...(ownerOperators?.length ? {
          forms: [{
            type: "owner-operators" as const,
            items: ownerOperators.map((o) => ({ ...o, pictures: pictures(o.business?.vehicle?.photos?.length ? o.business.vehicle.photos : o.car?.photos), docs: docLinks(o.documents) })),
            categories: categories.filter((c) => c.active).map((c) => ({ id: c.id, name: c.name, passengers: c.passengers })),
          }],
        } : {}),
        sections: [
          { title: "Drivers", rows: pendingDrivers.items.map(build.pendingDriver), empty: "No drivers waiting.", list: { source: "admin.drivers", nextCursor: pendingDrivers.nextCursor, fixed: { status: "PENDING" }, search: "Search by name or email" } },
          { title: "Fleets", rows: pendingProviders.items.map(build.pendingFleet), empty: "No fleets waiting.", list: { source: "admin.providers", nextCursor: pendingProviders.nextCursor, fixed: { status: "PENDING" }, search: "Search by name, EIN or email" } },
          { title: "Vehicles", rows: pendingVehicles.items.map(build.pendingVehicle), empty: "No vehicles waiting.", list: { source: "admin.vehicles", nextCursor: pendingVehicles.nextCursor, fixed: { status: "PENDING_VERIFICATION" }, search: "Search by car, plate, VIN or fleet" } },
        ],
      },
      people: {
        title: "Drivers & fleets", text: "Search everyone on the platform. Open a driver or fleet for their details and rides. Suspend one to stop them taking rides; suspending an account signs the person out everywhere.",
        stats: [
          { k: String(drivers.items.length) + (drivers.nextCursor ? "+" : ""), v: "drivers" },
          { k: String(providers.items.length) + (providers.nextCursor ? "+" : ""), v: "fleets" },
          { k: String(pending.drivers + pending.providers), v: "waiting for review" },
        ],
        sections: [
          { title: "Drivers", rows: drivers.items.map(build.driver), empty: "No drivers yet.", list: { source: "admin.drivers", nextCursor: drivers.nextCursor, search: "Search by name, email, phone or license", filters: [verificationFilter] } },
          { title: "Fleets", rows: providers.items.map(build.fleet), empty: "No fleets yet.", list: { source: "admin.providers", nextCursor: providers.nextCursor, search: "Search by name, EIN or owner email", filters: [verificationFilter] } },
        ],
      },
      vehicles: {
        title: "Vehicles", text: "Every vehicle on the platform. Suspend one to take it off the road.",
        stats: [
          { k: String(vehicles.items.length) + (vehicles.nextCursor ? "+" : ""), v: "vehicles" },
          { k: String(vehicles.items.filter((v) => ["APPROVED", "AVAILABLE", "ASSIGNED"].includes(v.status)).length), v: "in service" },
          { k: String(vehicles.items.filter((v) => v.status === "SUSPENDED").length), v: "suspended" },
        ],
        sections: [{
          title: "All vehicles", rows: vehiclePage.items.map(build.vehicle), empty: "No vehicles yet.",
          list: {
            source: "admin.vehicles", nextCursor: vehiclePage.nextCursor, search: "Search by make, model, plate, VIN or fleet",
            filters: [
              { key: "status", label: "Status", options: [{ value: "", label: "Any status" }, ...(["PENDING_VERIFICATION", "APPROVED", "AVAILABLE", "REJECTED", "SUSPENDED", "EXPIRED_DOCUMENTS"] as const).map((v) => ({ value: v, label: VEHICLE_STATUS[v] }))] },
              { key: "categoryId", label: "Class", options: [{ value: "", label: "Any class" }, ...categories.map((c) => ({ value: c.id, label: c.name }))] },
              { key: "providerId", label: "Fleet", options: fleetOptions },
            ],
          },
        }],
      },
      payouts: {
        title: "Payouts", text: "Every payout to fleets and drivers: their share of completed rides and drivers' tips. Payouts wait until the payee has connected Stripe.",
        stats: [
          { k: money(payoutTotals?.heldCents ?? 0), v: "held, waiting for Stripe" },
          { k: money(payoutTotals?.paidCents ?? 0), v: "sent so far" },
          { k: String(payoutTotals?.held?.byPayee.length ?? 0), v: "payees waiting" },
        ],
        notice: payoutPage ? undefined : "Couldn't load the payout history from the API. Try again in a moment.",
        sections: [...(payoutTotals?.held ? [{
          title: "Held for",
          rows: payoutTotals.held.byPayee.map((g) => ({
            id: `${g.payee.type}-${g.payee.id}`,
            title: g.payee.name,
            meta: `${g.payee.type === "DRIVER" ? "Driver" : "Fleet"} · ${plural(g.count, "payout")} waiting for Stripe`,
            value: money(g.amountCents),
            href: g.payee.type === "DRIVER" ? adminHref.driver(g.payee.id) : adminHref.fleet(g.payee.id),
          })),
          empty: "Nothing held right now.",
        }] : []), {
          title: "Payout history", rows: (payoutPage?.items ?? []).map((i) => payoutRow(i, "admin")), empty: "No payouts yet.",
          list: payoutPage ? {
            source: "admin.payouts", nextCursor: payoutPage.nextCursor, months: true,
            filters: [
              { key: "payeeType", label: "Payee", options: [{ value: "", label: "Fleets and drivers" }, { value: "PROVIDER", label: "Fleets" }, { value: "DRIVER", label: "Drivers" }] },
              ...PAYOUT_FILTERS,
              { key: "providerId", label: "Fleet", options: fleetOptions },
            ],
          } : undefined,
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
        forms: [{
          type: "pricing",
          categories: categories.map((c) => {
            const shown = toVehicleCategory(c);
            return {
              id: c.id, name: c.name, active: c.active, baseFareCents: c.baseFareCents, minimumFareCents: c.minimumFareCents, perKmBandCents: c.perKmBandCents,
              hourlyRateCents: c.hourlyRateCents ?? null,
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
      settings: {
        title: "Settings",
        text: "How riders pay, Rezerve's commission, the cancellation policy, hourly bookings, child seats and what fleets need, in one place. Changes apply to new bookings; booked rides keep their terms.",
        stats: [
          { k: paymentSettings?.commissionPercent !== undefined ? `${paymentSettings.commissionPercent}%` : "—", v: "commission on each fare" },
          { k: paymentSettings ? (paymentSettings.partialPaymentEnabled ? `${paymentSettings.depositPercent}%` : "Full fare") : "—", v: "paid when booking" },
          { k: hourly ? (hourly.enabled ? `${hourly.minHours}–${hourly.maxHours} h` : "Off") : "—", v: "hourly bookings" },
        ],
        notice: paymentSettings ? undefined : "Couldn't load the payment settings from the API. Try again in a moment.",
        forms: [
          ...(paymentSettings ? [{ type: "payments" as const, settings: paymentSettings }] : []),
          ...(paymentSettings?.cancelFeePercent !== undefined ? [{ type: "cancellation" as const, feePercent: paymentSettings.cancelFeePercent, freeHours: paymentSettings.freeCancelHours ?? 0 }] : []),
          ...(hourly ? [{ type: "hourly" as const, ...hourly, ratedClasses: categories.filter((c) => c.active && c.hourlyRateCents).length }] : []),
          ...(childSeats ? [{ type: "child-seats" as const, feeCents: childSeats.feeCents }] : []),
          ...(pickups ? [{ type: "pickups" as const, ...pickups }] : []),
          ...(fleetRules ? [{ type: "fleet-rules" as const, fleetTcpRequired: fleetRules.fleetTcpRequired }] : []),
        ],
        sections: [],
      },
      ...(customers && {
        riders: {
          title: "Riders",
          text: "Everyone who books rides. Open a rider for their details and rides. Suspending an account signs them out everywhere and stops new bookings.",
          stats: [
            { k: String(customers.items.length) + (customers.nextCursor ? "+" : ""), v: "riders" },
            { k: String(customers.items.filter((c) => c.status === "SUSPENDED").length), v: "suspended" },
            { k: String(customers.items.reduce((n, c) => n + c._count.customerBookings, 0)), v: "rides by these riders" },
          ],
          sections: [{
            title: "All riders", rows: customers.items.map(customerRow), empty: "No riders yet.",
            list: {
              source: "admin.customers", nextCursor: customers.nextCursor, search: "Search by name, email or phone",
              filters: [{ key: "status", label: "Account", options: [{ value: "", label: "Any account" }, { value: "ACTIVE", label: "Active" }, { value: "SUSPENDED", label: "Suspended" }] }],
            },
          }],
        },
      }),
      ...(fixedRoutes && {
        fixed: {
          title: "Fixed airport prices",
          text: "A set price between an airport and an area, such as LAX to Santa Monica, per vehicle class. Riders see the routes on the homepage, and a trip straight between the two ends gets the fixed price instead of the distance price. Trips with a stop, and classes without a price here, are priced by distance.",
          stats: [
            { k: String(fixedRoutes.filter((r) => r.active).length), v: "active routes" },
            { k: String(fixedRoutes.filter((r) => r.active && r.bothWays).length), v: "go both ways" },
            { k: String(audit.items.filter((a) => a.action.startsWith("fixed-route.")).length), v: "recent changes" },
          ],
          forms: [{ type: "fixed-routes" as const, routes: fixedRoutes, categories: categories.filter((c) => c.active).map((c) => ({ id: c.id, name: c.name })) }],
          sections: [],
        },
      }),
      site: {
        title: "Site content",
        text: "The website's highlight colour, and text on the public website, that you can change without a release. Changes show on the next page load.",
        stats: [
          { k: String((siteContent?.trustFacts.length || TRUST_FACTS.length)), v: "facts in the home page strip" },
          { k: siteContent?.trustFacts.length ? "Custom" : "Default", v: "fact list in use" },
          { k: siteContent?.updatedAt && siteContent.trustFacts.length ? when(siteContent.updatedAt, tz) : "—", v: "last changed" },
        ],
        notice: siteContent ? undefined : "Couldn't load the site content from the API. Try again in a moment.",
        forms: siteContent ? [{
          type: "accent-color" as const,
          accent: isSavedAccent(siteContent.accentColor) ? siteContent.accentColor : "default",
        }, {
          type: "trust-facts" as const,
          facts: siteContent.trustFacts.length ? siteContent.trustFacts : [...TRUST_FACTS],
          defaults: [...TRUST_FACTS],
          usingDefaults: !siteContent.trustFacts.length,
        }] : [],
        sections: [],
      },
      ...(safetyReports && {
        safety: {
          title: "Safety reports",
          text: "Problems riders and drivers reported on their rides, urgent ones first. Contact the reporter, mark it as being looked into, and resolve it with what you found: the reporter is emailed your note.",
          stats: [
            { k: String(stats?.safety?.open ?? safetyReports.items.filter((r) => r.status !== "RESOLVED").length), v: "open reports" },
            { k: String(stats?.safety?.urgent ?? safetyReports.items.filter((r) => r.urgent && r.status !== "RESOLVED").length), v: "urgent" },
            { k: String(safetyReports.items.filter((r) => r.status === "RESOLVED").length) + (safetyReports.nextCursor ? "+" : ""), v: "resolved" },
          ],
          sections: [
            { title: "To look into", rows: safetyReports.items.filter((r) => r.status !== "RESOLVED").map((r) => safetyRow(r, tz)), empty: "Nothing to look into." },
            { title: "Resolved", rows: safetyReports.items.filter((r) => r.status === "RESOLVED").map((r) => safetyRow(r, tz)), empty: "No resolved reports yet." },
          ],
        },
      }),
      audit: {
        title: "Audit log", text: "Sensitive changes, newest first: approvals, suspensions, price changes and more, with who made them.",
        stats: [{ k: String(audit.items.length) + (audit.nextCursor ? "+" : ""), v: "latest events" }, { k: String(audit.items.filter((a) => a.action.endsWith(".approved")).length), v: "approvals" }, { k: String(audit.items.filter((a) => /suspend|reject/.test(a.action)).length), v: "rejections and suspensions" }],
        sections: [{
          title: "Activity", rows: audit.items.map((a) => auditRow(a, tz)), empty: "Nothing recorded yet.",
          list: { source: "admin.audit", nextCursor: audit.nextCursor, search: "Search by action, person or record id", filters: AUDIT_FILTERS, months: true },
        }],
      },
    },
  };
}

const LOADERS: Record<Role, (tz: string) => Promise<DashboardConfig>> = { customer, driver, provider, admin };

/** Every dashboard ends with Account: details, password, job alerts (drivers) and deleting the account. */
function withAccount(config: DashboardConfig, me: Me, role: Role, places?: SavedPlace[]): DashboardConfig {
  const account: AccountSettings = {
    role, name: me.name, email: me.email, phone: me.phone ?? "", hasPassword: me.hasPassword,
    ...(role === "driver" ? { jobAlerts: me.newJobEmails } : {}),
    ...(me.emailOptOut ? { emailOptOut: me.emailOptOut } : {}),
    canDelete: role === "customer" || role === "driver",
    ...(places ? { places } : {}),
  };
  // Drivers who can take jobs go on and off shift above the jobs list (older API: no switch).
  const shift = role === "driver" && config.workspace.refreshEvery && me.availableForJobs !== undefined;
  return {
    ...config,
    workspace: shift ? { ...config.workspace, availability: { on: me.availableForJobs !== false, emails: me.newJobEmails } } : config.workspace,
    nav: [...config.nav, ACCOUNT_NAV],
    // Admin accounts are made by hand; everyone else is reminded until they confirm.
    ...(role !== "admin" && me.emailVerifiedAt === null && { confirmEmail: me.email }),
    panels: {
      ...config.panels,
      account: {
        title: "Account",
        text: role === "driver"
          ? "Your name, phone, password and emails. Your license and documents are under Profile."
          : role === "customer" ? "Your name, phone, password, saved places and emails." : "Your name, phone, password and emails.",
        stats: [],
        forms: [{ type: "account", account }],
        sections: [],
      },
    },
  };
}

/** Builds the signed-in user's dashboard from the API. */
export async function loadDashboard(user: SessionUser): Promise<DashboardConfig> {
  const [config, me, places] = await Promise.all([
    LOADERS[user.role](await viewerTimeZone()),
    api<Me>("/me"),
    // Riders' saved places; an older API without them just shows none.
    user.role === "customer" ? api<SavedPlace[]>("/me/places").catch(() => []) : undefined,
  ]);
  return withAccount(config, me, user.role, places);
}

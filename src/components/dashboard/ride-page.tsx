import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ArrowLeft, ArrowLeftRight, Baby, CarFront, ExternalLink, Phone, Plane, XCircle } from "lucide-react";
import { api, ApiError } from "@/lib/api/server";
import type { AdminDispute, AdminSafetyReport, AssignCandidate, Booking, BookingEvent, EmailLogEntry, SafetyReport } from "@/lib/api/types";
import { ReportProblem } from "@/components/booking/report-problem";
import { SAFETY_STATUS } from "@/lib/safety/categories";
import { requireRole } from "@/lib/auth/session";
import { getFleet } from "@/lib/catalog";
import { ACCOUNT_NAV, ADMIN_NAV, DRIVER_NAV, driverHeading, driverJobActions, driverJobButtons, PROVIDER_NAV } from "@/lib/dashboards/load";
import { adminRideActions, bookingImage, classPhotos, coverOf, isUrgent, LIVE, rideHref } from "@/lib/dashboards/rows";
import type { DashboardConfig } from "@/lib/dashboards/types";
import { BOOKING_STATUS, duration, miles, money, when } from "@/lib/format";
import { paymentTotals } from "@/lib/payments";
import { clockAt, pickupWhen, pickupZone, zoneName } from "@/lib/pickup-time";
import { viewerTimeZone } from "@/lib/time-zone";
import { flightStatusUrl, isAirportPickup, seatsLabel } from "@/lib/ride-extras";
import { getPickupInfo } from "@/lib/booking-options";
import { pickupAirport, pickupTerms } from "@/lib/pickup-info";
import { PickupTerms } from "@/components/booking/pickup-terms";
import { cn } from "@/lib/utils";
import { formatPhone } from "@/lib/phone";
import { AssignDriverCard, EditBookingCard, RefundCard } from "./admin-ride-tools";
import { DashboardSubpage } from "./dashboard-shell";
import { DriverStatusBar } from "./driver-status-bar";
import { RowButtons, StatusPill } from "./panel-view";
import { RideActions } from "./ride-actions";
import { RideMap } from "./ride-map";
import { VehiclePhoto } from "./vehicle-photo";

export type RideRole = "driver" | "provider" | "admin";

/** Where each role reads one ride and its steps; the API only answers for rides they may see. */
const API: Record<RideRole, { ride: (id: string) => string; events: (id: string) => string }> = {
  driver: { ride: (id) => `/jobs/${id}`, events: (id) => `/jobs/${id}/events` },
  provider: { ride: (id) => `/providers/me/bookings/${id}`, events: (id) => `/providers/me/bookings/${id}/events` },
  admin: { ride: (id) => `/admin/bookings/${id}`, events: (id) => `/admin/bookings/${id}/events` },
};
const NAV: Record<RideRole, DashboardConfig["nav"]> = { driver: DRIVER_NAV, provider: PROVIDER_NAV, admin: ADMIN_NAV };

/** The list the ride sits in, to go back to (and to light up in the menu). */
function listOf(role: RideRole, b: Booking) {
  if (role === "driver") return LIVE.includes(b.status) ? { view: "mine", label: "My jobs" } : { view: "history", label: "Ride history" };
  if (role === "provider") return { view: "bookings", label: "Bookings" };
  return { view: "queue", label: "Bookings" };
}

/** Statuses where an admin may change a ride, and where its time may still move (no driver yet). As the API checks. */
const ADMIN_EDITABLE: Booking["status"][] = ["PENDING", "SEARCHING", "AWAITING_PROVIDER", "DRIVER_ASSIGNED", "CONFIRMED", "DRIVER_EN_ROUTE", "DRIVER_ARRIVED"];
const TIME_EDITABLE: Booking["status"][] = ["PENDING", "SEARCHING", "AWAITING_PROVIDER"];
/** Statuses where the driver may still be changed (assigned, not on the way yet). As the API checks. */
const REASSIGNABLE: Booking["status"][] = ["DRIVER_ASSIGNED", "CONFIRMED"];
/** Rides that took place can be refunded after the ride (matches the API); earlier ones are cancelled instead. */
const REFUNDABLE: Booking["status"][] = ["COMPLETED", "PAYMENT_PENDING", "PAID"];

/** What each email is, for the admin's email log. */
const EMAIL_LABEL: Record<string, string> = {
  "booking-confirmed": "Booking confirmed (to the rider)",
  "driver-assigned": "Driver on the way (to the rider)",
  "ride-cancelled": "Ride cancelled",
  "ride-receipt": "Receipt (to the rider)",
  "no-driver-admin": "No driver yet (to admins)",
  "no-driver-rider": "Still finding a driver (to the rider)",
  "new-job-driver": "New job (to a driver)",
  "new-booking-admin": "New booking (to admins)",
  "dispute-opened-admin": "Chargeback opened (to admins)",
  "dispute-closed-admin": "Chargeback decided (to admins)",
  "safety-report-admin": "Problem reported (to admins)",
  "safety-resolved-reporter": "Report resolved (to the reporter)",
  "ride-refunded": "Refund after the ride (to the rider)",
  "new-job-fleet": "New ride (to a fleet)",
  "job-assigned-driver": "Ride given (to the driver)",
  "job-removed-driver": "Ride moved off (to the driver)",
};

const TRIP: Record<Booking["tripType"], string> = { ONE_WAY: "One way", ROUND_TRIP: "Round trip", HOURLY: "By the hour" };
const plural = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`}`;
const initials = (name: string) => name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? "").join("");
const telOf = (phone: string) => phone.replace(/[^\d+]/g, "");

/** A ride in full for its driver, its fleet or an admin: the car, the route, who's involved, the money and each step. */
export async function RidePage({ role, params }: { role: RideRole; params: Promise<{ id: string }> }) {
  const { id } = await params;
  // Set-off times depend on now: render per request.
  await connection();
  const user = await requireRole(role, rideHref(role, id));
  const key = encodeURIComponent(id);
  let b: Booking;
  let events: BookingEvent[];
  try {
    [b, events] = await Promise.all([
      api<Booking>(API[role].ride(key)),
      api<BookingEvent[]>(API[role].events(key)).catch(() => []),
    ]);
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 400)) notFound();
    throw error;
  }
  const [tz, classes] = await Promise.all([viewerTimeZone(), getFleet()]);
  // Admins give a ride with no driver to one; admins and the fleet can move a ride to another driver until it starts.
  const waiting = role === "admin" && b.status === "SEARCHING" && !b.driver;
  const changeable = (role === "admin" || role === "provider") && !!b.driver && REASSIGNABLE.includes(b.status);
  const candidatesUrl = role === "admin" ? `/admin/bookings/${key}/candidates` : `/providers/me/bookings/${key}/candidates`;
  const [candidates, emails, adminReports, myReports] = await Promise.all([
    waiting || changeable ? api<AssignCandidate[]>(candidatesUrl).catch(() => null) : Promise.resolve(null),
    role === "admin" ? api<EmailLogEntry[]>(`/admin/bookings/${key}/emails`).catch(() => null) : Promise.resolve(null),
    // Problem reports on this ride (an older API has none).
    role === "admin" ? api<{ items: AdminSafetyReport[] }>("/admin/safety-reports", { query: { bookingId: b.id, limit: 50 } }).then((p) => p.items).catch(() => [] as AdminSafetyReport[]) : Promise.resolve([] as AdminSafetyReport[]),
    role === "driver" ? api<SafetyReport[]>("/safety-reports/mine", { query: { bookingId: b.id } }).catch(() => [] as SafetyReport[]) : Promise.resolve([] as SafetyReport[]),
  ]);
  const zone = pickupZone(b.pickupLat, b.pickupLng);
  const clock = clockAt(zone, new Date(b.scheduledAt));
  const editable = role === "admin" && ADMIN_EDITABLE.includes(b.status);

  const nav = [...NAV[role], ACCOUNT_NAV];
  const list = listOf(role, b);
  const back = list.view === nav[0].id ? user.path : `${user.path}?view=${list.view}`;
  const photo = bookingImage(b, classPhotos(classes));
  const ownPhoto = !!coverOf(b.vehicle);
  const cancelled = b.status === "CANCELLED";
  const hourly = b.tripType === "HOURLY";
  const round = b.tripType === "ROUND_TRIP";
  const fare = b.finalFareCents ?? b.quotedFareCents;
  const pay = paymentTotals(b);
  const actions = role === "driver" ? driverJobActions(b, tz) : role === "admin" ? adminRideActions(b) : [];
  const buttons = role === "driver" ? driverJobButtons(b) : [];
  // Phones: the driver's next step moves to a big button pinned at the bottom.
  const step = role === "driver" ? actions.find((a) => a.op.kind === "job.status") : undefined;
  const heading = role === "driver" ? driverHeading(b) : null;
  const others = actions.filter((a) => a !== step);
  const title = hourly ? `${b.pickupAddress.split(",")[0]}, by the hour` : `${b.pickupAddress.split(",")[0]} to ${b.dropoffAddress.split(",")[0]}`;

  const seats = seatsLabel(b);
  // Before the pickup: how long to wait, and where riders meet the driver at an airport.
  const airport = pickupAirport(b.pickupAddress) ?? isAirportPickup(b.pickupAddress);
  const terms = ADMIN_EDITABLE.includes(b.status)
    ? pickupTerms(await getPickupInfo(), { airport, from: b.flightNumber ? "landing" : "pickup", viewer: "driver" })
    : null;
  const facts: [string, string][] = [
    [b.finalFareCents !== null ? "Fare" : "Upfront price", money(fare)],
    ["Class", b.category.name],
    hourly ? ["Booked for", b.hours ? plural(b.hours, "hour") : "By the hour"] : ["Distance", `${miles(b.distanceKm)}${round ? " each way" : ""}`],
    ["Group", `${plural(b.passengers, "rider")}${b.luggage !== undefined ? `, ${plural(b.luggage, "bag")}` : ""}`],
  ];

  const details: [string, string][] = [
    ["Booked", when(b.createdAt, tz)],
    // A Ride now ride's pickup time moves to when a driver takes it; riders asked at booking time.
    [b.timing === "IMMEDIATE" ? "Requested" : "Pickup time", pickupWhen(b.timing === "IMMEDIATE" ? b.createdAt : b.scheduledAt, b.pickupLat, b.pickupLng)],
    ["Trip", TRIP[b.tripType]],
    ...(hourly ? [] : [["Drive time", `About ${duration(b.durationMinutes)}${round ? " each way" : ""}`] as [string, string]]),
    ...(b.completedAt ? [["Completed", when(b.completedAt, tz)] as [string, string]] : []),
    ...(b.cancelledAt ? [["Cancelled", when(b.cancelledAt, tz)] as [string, string]] : []),
  ];

  // Booked with a ride back (or this is one): the other ride of the trip.
  const linked = b.returnRide ? { ride: b.returnRide, label: "Ride back" } : b.returnOf ? { ride: b.returnOf, label: "Ride there" } : null;

  // The rider who booked; the passenger when they booked for someone else.
  const people: { role: string; name: string; lines: string[]; phone?: string | null }[] = [
    ...(b.customer ? [{ role: b.passengerName ? "Booked by" : "Rider", name: b.customer.name, lines: [b.customer.email ?? ""].filter(Boolean), phone: b.customer.phone }] : []),
    ...(b.passengerName ? [{ role: "Passenger", name: b.passengerName, lines: [], phone: b.passengerPhone }] : []),
    ...(b.driver ? [{ role: "Driver", name: b.driver.user.name, lines: [b.provider?.displayName ?? ""].filter(Boolean) }] : []),
  ];

  const ledger: [string, string, string?][] = [
    ["Upfront price", money(b.quotedFareCents)],
    ...(b.finalFareCents !== null && b.finalFareCents !== b.quotedFareCents ? [["Final fare", money(b.finalFareCents)] as [string, string]] : []),
    ...(pay.advance > 0 ? [[b.paymentMode === "DEPOSIT" ? `Deposit paid (${b.depositPercent ?? 0}%)` : "Paid when booking", money(pay.advance)] as [string, string]] : []),
    ...(pay.balance > 0 ? [["Balance paid after the ride", money(pay.balance)] as [string, string]] : []),
    ...(pay.refunded > 0 ? [["Refunded to the rider", `−${money(pay.refunded)}`, "text-destructive"] as [string, string, string]] : []),
    ...(pay.tip > 0 ? [["Tip", money(pay.tip)] as [string, string]] : []),
  ];
  const payNote = cancelled
    ? pay.refunded > 0 ? "Refunds reach the rider's card in 5 to 10 business days." : pay.net > 0 ? "Part of the fare was kept under the cancellation rules." : "Nothing was charged."
    : b.paymentMode === null ? "Paid to the driver after the ride. Nothing is charged online."
    : pay.due > 0 ? `${money(pay.due)} is still to be paid${b.paymentMode === "DEPOSIT" ? " after the ride" : ""}.`
    : "Paid in full by card.";

  return (
    <DashboardSubpage user={user} nav={nav} active={list.view}>
      <Link href={back} className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft aria-hidden className="size-4" /> Back to {list.label.toLowerCase()}
      </Link>

      <section className="overflow-hidden rounded-2xl bg-card ring-1 ring-foreground/5 lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        <figure className="relative aspect-[16/10] bg-muted lg:aspect-auto lg:min-h-[20rem]">
          {photo
            ? <VehiclePhoto src={photo} alt={b.vehicle ? `${b.vehicle.color} ${b.vehicle.make} ${b.vehicle.model}` : `${b.category.name} class car`} sizes="(min-width: 1024px) 32rem, 100vw" eager />
            : <div className="grid h-full place-items-center"><CarFront aria-hidden className="size-12 text-muted-foreground" /></div>}
          {photo && !ownPhoto && (
            <figcaption className="absolute bottom-3 left-3 rounded-full bg-background/90 px-2.5 py-1 text-[11px] font-medium shadow-sm backdrop-blur">
              {b.category.name} class photo
            </figcaption>
          )}
        </figure>

        <div className="flex flex-col gap-5 p-5 md:p-6">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              <span className="font-medium tracking-wide text-foreground">{b.reference}</span>
              <StatusPill label={BOOKING_STATUS[b.status]} />
            </div>
            <h1 className="text-2xl font-semibold leading-tight tracking-tight md:text-[1.75rem]">{title}</h1>
            <p className="text-sm text-muted-foreground">{b.timing === "IMMEDIATE" ? "Requested " : ""}{pickupWhen(b.timing === "IMMEDIATE" ? b.createdAt : b.scheduledAt, b.pickupLat, b.pickupLng)}</p>
          </div>

          <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl bg-foreground/[0.06] ring-1 ring-foreground/[0.06] sm:grid-cols-4">
            {facts.map(([k, v]) => (
              <div key={k} className="bg-card px-3.5 py-3">
                <dt className="text-xs text-muted-foreground">{k}</dt>
                <dd className="mt-0.5 text-[15px] font-semibold leading-snug tabular-nums [overflow-wrap:anywhere]">{v}</dd>
              </div>
            ))}
          </dl>

          <div className="flex items-center gap-3 text-sm">
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-muted"><CarFront aria-hidden className="size-4" /></span>
            {b.vehicle ? (
              <p className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                <span className="font-medium">{b.vehicle.year} {b.vehicle.make} {b.vehicle.model}</span>
                <span className="text-muted-foreground">{b.vehicle.color}</span>
                <span className="rounded-md border border-foreground/15 px-1.5 py-0.5 text-xs font-semibold tracking-wider">{b.vehicle.licensePlate}</span>
              </p>
            ) : (
              <p className="text-muted-foreground">{cancelled ? "No car was assigned." : "The car and driver are set when a driver accepts."}</p>
            )}
          </div>

          {(actions.length > 0 || buttons.length > 0) && (
            <div className="mt-auto space-y-3 border-t pt-4">
              {buttons.length > 0 && <RowButtons buttons={buttons} />}
              {actions.length > 0 && (step ? (
                <>
                  <div className="hidden lg:block"><RideActions actions={actions} back={back} /></div>
                  {others.length > 0 && <div className="lg:hidden"><RideActions actions={others} back={back} /></div>}
                </>
              ) : <RideActions actions={actions} back={back} />)}
            </div>
          )}
        </div>
      </section>

      {cancelled && (
        <p role="status" className="flex items-start gap-2.5 rounded-2xl border border-destructive/20 bg-destructive/5 px-4 py-3 text-sm">
          <XCircle aria-hidden className="mt-0.5 size-4 shrink-0 text-destructive" />
          <span>Cancelled{b.cancelledAt ? ` ${when(b.cancelledAt, tz)}` : ""}{b.cancelReason ? `. Reason: ${b.cancelReason}` : "."}</span>
        </p>
      )}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:items-start">
        <div className="space-y-5">
          <Card title="Route">
            <ol className="relative mb-5 space-y-5">
              <span aria-hidden className="absolute bottom-3 left-[7px] top-3 border-l-2 border-dashed border-foreground/15" />
              <Stop kind="pickup" label="Pickup" address={b.pickupAddress} time={pickupWhen(b.scheduledAt, b.pickupLat, b.pickupLng)} />
              {!hourly && <Stop kind="dropoff" label="Drop-off" address={b.dropoffAddress} time={b.completedAt ? `Arrived ${when(b.completedAt, tz)}` : `${miles(b.distanceKm)}, about ${duration(b.durationMinutes)}${round ? " each way" : ""}`} />}
              {hourly && <Stop kind="dropoff" label="Then" address="Wherever the rider asks, by the hour" />}
            </ol>
            <RideMap pickup={{ lat: b.pickupLat, lng: b.pickupLng }} dropoff={hourly ? undefined : { lat: b.dropoffLat, lng: b.dropoffLng }} />
          </Card>

          <Card title="Trip details">
            <dl className="grid gap-x-6 sm:grid-cols-2">
              {details.map(([k, v]) => (
                <div key={k} className="border-b border-foreground/[0.06] py-3">
                  <dt className="text-xs text-muted-foreground">{k}</dt>
                  <dd className="mt-0.5 text-sm font-medium">{v}</dd>
                </div>
              ))}
            </dl>
            {(b.flightNumber || seats) && (
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {b.flightNumber && (
                  <div className="flex items-start gap-3 rounded-xl bg-muted/60 px-4 py-3 text-sm">
                    <Plane aria-hidden className="mt-0.5 size-4 shrink-0 text-brand-ink" />
                    <div className="min-w-0">
                      <p className="text-xs text-muted-foreground">Arrival flight</p>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-3 font-medium">
                        {b.flightNumber}
                        <a href={flightStatusUrl(b.flightNumber)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs font-normal underline underline-offset-4">
                          Live status<ExternalLink aria-hidden className="size-3" />
                        </a>
                      </p>
                      {role === "driver" && <p className="mt-1 text-xs text-muted-foreground">Check it before you leave: an early or late landing changes when the rider is ready.</p>}
                    </div>
                  </div>
                )}
                {seats && (
                  <div className="flex items-start gap-3 rounded-xl bg-primary/10 px-4 py-3 text-sm">
                    <Baby aria-hidden className="mt-0.5 size-4 shrink-0 text-brand-ink" />
                    <div className="min-w-0">
                      <p className="text-xs text-muted-foreground">{role === "driver" ? "Bring and install" : "Child seats"}</p>
                      <p className="mt-0.5 font-medium">{seats}</p>
                    </div>
                  </div>
                )}
              </div>
            )}
            {linked && (
              <div className="mt-4 flex items-start gap-3 rounded-xl bg-muted/60 px-4 py-3 text-sm">
                <ArrowLeftRight aria-hidden className="mt-0.5 size-4 shrink-0 text-brand-ink" />
                <div className="min-w-0">
                  <p className="text-xs text-muted-foreground">Booked with a {linked.label.toLowerCase()} (a separate ride)</p>
                  <p className="mt-0.5 font-medium">
                    {role === "admin"
                      ? <Link href={`/dashboard/admin/rides/${linked.ride.id}`} className="underline underline-offset-4">{linked.ride.reference}</Link>
                      : linked.ride.reference}
                    <span className="font-normal text-muted-foreground"> · {pickupWhen(linked.ride.scheduledAt, linked.ride.pickupLat, linked.ride.pickupLng)}</span>
                  </p>
                  <p className="truncate text-xs text-muted-foreground">{linked.ride.pickupAddress} to {linked.ride.dropoffAddress}</p>
                </div>
              </div>
            )}
            {terms && <PickupTerms {...terms} driver className="mt-4" />}
            {b.notes && (
              <div className="mt-4 rounded-xl bg-muted/60 px-4 py-3 text-sm">
                <p className="text-xs text-muted-foreground">Note from the rider</p>
                <p className="mt-0.5 whitespace-pre-line">{b.notes}</p>
              </div>
            )}
          </Card>

          {role === "driver" && <ReportProblem bookingId={b.id} as="driver" reports={myReports} tz={tz} />}

          {role === "admin" && adminReports.length > 0 && (
            <Card title={`Problem reports (${adminReports.length})`}>
              <ul className="divide-y divide-foreground/[0.06]">
                {adminReports.map((r) => (
                  <li key={r.id} className="space-y-1 py-3 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                      <p className="text-sm font-medium">{r.urgent && <span className="text-destructive">Urgent · </span>}{r.categoryLabel}</p>
                      <span className="text-xs text-muted-foreground">{SAFETY_STATUS[r.status]}</span>
                    </div>
                    <p className="whitespace-pre-line text-sm">{r.description}</p>
                    <p className="text-xs text-muted-foreground">From {r.reporter.name}, the {r.reporter.as} · {when(r.createdAt, tz)}</p>
                    {r.resolutionNote && <p className="text-xs">Note: {r.resolutionNote}</p>}
                  </li>
                ))}
              </ul>
              <Link href="/dashboard/admin?view=safety" className="mt-3 inline-block text-sm font-medium text-brand-ink hover:underline">Handle them under Safety</Link>
            </Card>
          )}

          {role === "admin" && (
            <Card title="Emails">
              {emails === null ? (
                <p className="text-sm text-muted-foreground">Couldn&apos;t load the emails. Try again in a moment.</p>
              ) : emails.length === 0 ? (
                <p className="text-sm text-muted-foreground">No emails about this ride yet.</p>
              ) : (
                <ul className="divide-y divide-foreground/[0.06]">
                  {emails.map((m) => {
                    const state = m.sentAt ? "Sent" : m.lastError ? "Not sent" : "Waiting";
                    return (
                      <li key={m.id} className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1 py-3 first:pt-0 last:pb-0">
                        <div className="min-w-0">
                          <p className="text-sm font-medium">{EMAIL_LABEL[m.template] ?? m.template}</p>
                          <p className="text-xs text-muted-foreground [overflow-wrap:anywhere]">
                            To {m.user ? `${m.user.name} (${m.user.email})` : "a deleted account"} · {when(m.sentAt ?? m.createdAt, tz)}
                          </p>
                          {!m.sentAt && m.lastError && <p className="mt-0.5 text-xs text-destructive">{m.lastError}{m.attempts > 1 ? ` (tried ${m.attempts} times)` : ""}</p>}
                        </div>
                        <StatusPill label={state} />
                      </li>
                    );
                  })}
                </ul>
              )}
            </Card>
          )}
        </div>

        <div className="space-y-5">
          {(waiting || changeable) && (
            <AssignDriverCard
              bookingId={b.id} candidates={candidates} urgent={waiting && isUrgent(b)}
              scope={role === "provider" ? "provider" : "admin"} change={changeable} seats={seats || undefined}
            />
          )}
          {editable && (
            <EditBookingCard
              bookingId={b.id} zone={zone} zoneLabel={zoneName(zone, new Date(b.scheduledAt))}
              date={clock.date} time={`${String(Math.floor(clock.minutes / 60)).padStart(2, "0")}:${String(Math.floor(clock.minutes % 60)).padStart(2, "0")}`}
              canMoveTime={TIME_EDITABLE.includes(b.status)} scheduledAt={b.scheduledAt}
              notes={b.notes ?? ""} passengerName={b.passengerName ?? ""} passengerPhone={b.passengerPhone ?? ""}
            />
          )}
          <Card title="People">
            {people.length ? (
              <ul className="divide-y divide-foreground/[0.06]">
                {people.map((p) => (
                  <li key={p.role} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                    <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-primary/15 text-sm font-semibold text-brand-ink">{initials(p.name)}</span>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs text-muted-foreground">{p.role}</p>
                      <p className="truncate text-sm font-medium">{p.name}</p>
                      {p.lines.map((l) => <p key={l} className="truncate text-xs text-muted-foreground">{l}</p>)}
                    </div>
                    {p.phone && (
                      <a href={`tel:${telOf(p.phone)}`} className="inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors hover:bg-muted">
                        <Phone aria-hidden className="size-3.5" />{formatPhone(p.phone)}
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">No driver yet.</p>
            )}
          </Card>

          <Card title="Payment">
            <dl className="space-y-2.5 text-sm">
              {ledger.map(([k, v, tone]) => (
                <div key={k} className="flex items-baseline justify-between gap-4">
                  <dt className="text-muted-foreground">{k}</dt>
                  <dd className={cn("font-medium tabular-nums", tone)}>{v}</dd>
                </div>
              ))}
              <div className="flex items-baseline justify-between gap-4 border-t pt-3">
                <dt className="font-semibold">{cancelled ? "Charged" : "Total"}</dt>
                <dd className="text-lg font-semibold tabular-nums">{money(cancelled ? Math.max(0, pay.net) : fare + pay.tip - pay.refunded)}</dd>
              </div>
            </dl>
            <p className="mt-3 text-xs text-muted-foreground">{payNote}</p>
          </Card>

          {role === "admin" && (!!b.refunds?.length || (REFUNDABLE.includes(b.status) && !!b.refundableCents)) && (
            <Card title="Refunds">
              {!!b.refunds?.length && (
                <ul className="mb-4 divide-y divide-foreground/[0.06]">
                  {b.refunds.map((r) => (
                    <li key={r.id} className="space-y-0.5 py-2.5 first:pt-0">
                      <div className="flex items-baseline justify-between gap-3">
                        <p className="text-sm font-medium">{money(r.amountCents)} refunded</p>
                        <span className="text-xs text-muted-foreground">{when(r.createdAt, tz)}</span>
                      </div>
                      <p className="text-sm text-muted-foreground">{r.reason}</p>
                      <p className={cn("text-xs", r.recoveryError ? "text-destructive" : "text-muted-foreground")}>
                        {!r.takeBack ? "Paid by Rezerve; payouts left as they were."
                          : r.recoveryError ? `${money(r.recoveredCents)} taken back from payouts so far. The rest is retried hourly: ${r.recoveryError}`
                            : `${money(r.recoveredCents)} taken back from the fleet's and driver's payouts.`}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
              {REFUNDABLE.includes(b.status) && !!b.refundableCents && <RefundCard bookingId={b.id} refundableCents={b.refundableCents} />}
            </Card>
          )}

          {role === "admin" && !!b.disputes?.length && (
            <Card title="Chargeback">
              <div className="space-y-4">
                {b.disputes.map((d) => <DisputeFacts key={d.id} d={d} />)}
              </div>
            </Card>
          )}

          <Card title="Timeline">
            {events.length ? (
              <ol className="space-y-0">
                {events.map((e, i) => (
                  <li key={e.id} className="relative flex gap-3 pb-4 last:pb-0">
                    {i < events.length - 1 && <span aria-hidden className="absolute bottom-0 left-[5px] top-4 w-px bg-foreground/15" />}
                    <span aria-hidden className={cn("relative mt-1.5 size-[11px] shrink-0 rounded-full ring-4 ring-card", i === events.length - 1 ? (e.toStatus === "CANCELLED" ? "bg-destructive" : "bg-primary") : "bg-foreground/30")} />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium">{BOOKING_STATUS[e.toStatus]}</p>
                      <p className="text-xs text-muted-foreground">
                        {when(e.createdAt, tz)}{e.actor ? ` · ${e.actor.name}${e.actor.role === "ADMIN" ? " (Rezerve)" : ""}` : ""}
                      </p>
                      {e.note && <p className="mt-1 text-xs">{e.note}</p>}
                    </div>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-sm text-muted-foreground">No steps recorded yet.</p>
            )}
          </Card>
        </div>
      </div>

      {role === "driver" && (step || heading) && (
        <DriverStatusBar
          action={step} navigate={heading?.href} next={heading?.label}
          keepAwake={["DRIVER_EN_ROUTE", "DRIVER_ARRIVED", "IN_PROGRESS"].includes(b.status)}
          bookingId={b.id} shareLocation={["DRIVER_EN_ROUTE", "DRIVER_ARRIVED", "IN_PROGRESS"].includes(b.status)}
        />
      )}
    </DashboardSubpage>
  );
}

/** One chargeback: what the rider's bank says, the deadline, and what happened to the payouts. */
function DisputeFacts({ d }: { d: AdminDispute }) {
  const what = d.payment.kind === "TIP" ? "the tip" : d.payment.kind === "BALANCE" ? "the balance" : "the fare";
  const due = d.evidenceDueBy ? new Date(d.evidenceDueBy).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "America/Los_Angeles" }) : null;
  const text = d.open
    ? `The rider disputed ${money(d.amountCents)} of ${what} with their bank: ${d.reasonText}. Stripe holds that amount from the platform until the bank decides, and this payment's payouts wait.${due ? ` Send evidence by ${due}, or the rider wins.` : ""}`
    : d.outcome === "won"
      ? `The bank decided in your favour. The ${money(d.amountCents)} is back and the held payouts went out.`
      : `The rider won ${money(d.amountCents)}. ${money(d.recoveredCents)} was taken back from the fleet and driver${d.recoveryError ? `; the rest couldn't be yet (${d.recoveryError}). It's retried every hour.` : "."}`;
  return (
    <div className="space-y-2 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-medium", d.open || d.recoveryError ? "bg-destructive/10 text-destructive" : d.outcome === "won" ? "bg-primary/15 text-brand-ink" : "bg-muted text-muted-foreground")}>
          {d.open ? "Open" : d.outcome === "won" ? "Won" : "Lost"}
        </span>
        <span className="font-medium tabular-nums">{money(d.amountCents)}</span>
      </div>
      <p className="text-muted-foreground">{text}</p>
      <a href={d.stripeUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 font-medium text-brand-ink underline-offset-4 hover:underline">
        <ExternalLink aria-hidden className="size-3.5" />{d.open ? "Answer it in Stripe" : "See it in Stripe"}
      </a>
    </div>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl bg-card p-5 ring-1 ring-foreground/5 md:p-6">
      <h2 className="mb-4 text-[15px] font-semibold tracking-tight">{title}</h2>
      {children}
    </section>
  );
}

function Stop({ kind, label, address, time }: { kind: "pickup" | "dropoff"; label: string; address: string; time?: string }) {
  return (
    <li className="relative flex gap-3">
      <span
        aria-hidden
        className={cn(
          "relative mt-1 size-4 shrink-0 border-[3px] border-foreground",
          kind === "pickup" ? "rounded-full bg-primary" : "rounded-[4px] bg-card",
        )}
      />
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="text-sm font-medium">{address}</p>
        {time && <p className="text-xs text-muted-foreground">{time}</p>}
      </div>
    </li>
  );
}

import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeftRight, CalendarDays, CreditCard, CarFront, CheckCircle2, Download, MapPin, Navigation, ReceiptText, Repeat2, ShieldAlert, UserRound, XCircle } from "lucide-react";
import { BookingSkeleton } from "@/components/booking/booking-skeleton";
import { CancelBooking } from "@/components/booking/cancel-booking";
import { LinkedRideCard } from "@/components/booking/linked-ride";
import { ChangeBooking } from "@/components/booking/change-booking";
import { FlightField } from "@/components/booking/flight-field";
import { isAirportPickup, seatsLabel } from "@/lib/ride-extras";
import { RateRide } from "@/components/booking/rate-ride";
import { PrintReceipt } from "@/components/booking/print-receipt";
import { FinishPayment, TipDriver } from "@/components/payments/ride-payment";
import { LiveRide } from "@/components/booking/live-ride";
import { LiveDriverMap } from "@/components/booking/live-driver-map";
import { RideTracker, type TrackerStep } from "@/components/booking/ride-tracker";
import { buttonVariants } from "@/components/ui/button";
import { VehiclePhoto } from "@/components/dashboard/vehicle-photo";
import { absoluteMediaUrl } from "@/lib/catalog";
import { api, ApiError } from "@/lib/api/server";
import type { Booking, BookingEvent, BookingStatus, SafetyReport } from "@/lib/api/types";
import { ReportProblem } from "@/components/booking/report-problem";
import { requireRole } from "@/lib/auth/session";
import { BOOKING_STATUS, duration, miles, money, when } from "@/lib/format";
import { paymentTotals, refundIfCancelled, STRIPE_KEY } from "@/lib/payments";
import { viewerTimeZone } from "@/lib/time-zone";
import { clockAt, pickupWhen, pickupZone, zoneName } from "@/lib/pickup-time";
import { againHref } from "@/lib/dashboards/rows";
import { getChildSeatFee, getPickupInfo } from "@/lib/booking-options";
import { pickupAirport, pickupTerms } from "@/lib/pickup-info";
import { PickupTerms } from "@/components/booking/pickup-terms";
import { AddToCalendar, ShareTrip } from "@/components/booking/trip-tools";
import { SITE_URL } from "@/lib/site-url";
import { TrackBooked } from "@/components/analytics/track-booked";

export const metadata: Metadata = { title: "Your ride", robots: { index: false } };

/** The normal path of a ride, shown as a timeline. */
const PATH = ["SEARCHING", "DRIVER_ASSIGNED", "DRIVER_EN_ROUTE", "DRIVER_ARRIVED", "IN_PROGRESS", "COMPLETED"] as const satisfies readonly BookingStatus[];
type PathStatus = (typeof PATH)[number];
const onPath = (s: BookingStatus): s is PathStatus => (PATH as readonly BookingStatus[]).includes(s);
/** Short labels for the tracker's step list. */
const STEP_LABEL: Record<PathStatus, string> = {
  SEARCHING: "Finding a driver",
  DRIVER_ASSIGNED: "Driver confirmed",
  DRIVER_EN_ROUTE: "Driver on the way",
  DRIVER_ARRIVED: "Driver at pickup",
  IN_PROGRESS: "Ride in progress",
  COMPLETED: "Arrived",
};
/** "4:15 PM", or "Dec 11 · 4:15 PM" when it wasn't today. */
function stepTime(iso: string, tz?: string) {
  const d = new Date(iso);
  const time = d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: tz });
  const day = (x: Date) => x.toLocaleDateString("en-US", { timeZone: tz });
  return day(d) === day(new Date()) ? time : `${d.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: tz })} · ${time}`;
}
/** A rider may cancel until the ride starts (matches the API). */
/** A rider may change the time, note or passenger until a driver accepts (matches the API). */
const EDITABLE: BookingStatus[] = ["PENDING", "SEARCHING", "AWAITING_PROVIDER"];
/** Rides can be rated for 30 days after they end (matches the API). */
const RATE_WITHIN_MS = 30 * 24 * 3600 * 1000;
const canStillRate = (completedAt: string) => Date.now() - Date.parse(completedAt) < RATE_WITHIN_MS;

/** As the API: alerts start an hour before pickup, and rides no one took are cancelled 30 minutes after it. */
const WORRY_BEFORE_MS = 60 * 60_000;
const RIDE_NOW_WORRY_MS = 10 * 60_000;

/**
 * Still no driver close to pickup (an hour before, or 10 minutes into a ride
 * booked for now): what the rider should know, instead of "you'll see them
 * the moment one accepts".
 */
function noDriverYet(b: { status: string; driver?: unknown; timing: "IMMEDIATE" | "SCHEDULED"; scheduledAt: string; createdAt: string }, pickup: string) {
  if (b.status !== "SEARCHING" || b.driver) return undefined;
  const now = Date.now();
  const soon = b.timing === "IMMEDIATE"
    ? now - Date.parse(b.createdAt) >= RIDE_NOW_WORRY_MS
    : Date.parse(b.scheduledAt) - now <= WORRY_BEFORE_MS;
  if (!soon) return undefined;
  return {
    title: "Still finding your driver",
    text: `No driver has taken your ride yet${b.timing === "IMMEDIATE" ? "" : ` for ${pickup}`}. We're still offering it, and our team knows. If no one takes it ${b.timing === "IMMEDIATE" ? "within 30 minutes of your request" : "by 30 minutes after pickup time"}, we cancel it and refund you in full. You can also cancel now for free.`,
  };
}
const CANCELLABLE: BookingStatus[] = ["PENDING", "SEARCHING", "AWAITING_PROVIDER", "DRIVER_ASSIGNED", "CONFIRMED", "DRIVER_EN_ROUTE", "DRIVER_ARRIVED"];
/** The arrival flight can change until the ride starts: flights get rebooked. */
const FLIGHT_EDITABLE = CANCELLABLE;
/** Riders can send a live link until the ride ends (matches the API). */
const SHAREABLE: BookingStatus[] = [...CANCELLABLE, "IN_PROGRESS"];

async function RideContent({ params, searchParams }: PageProps<"/rides/[id]">) {
  const { id } = await params;
  const query = await searchParams;
  await requireRole("customer", `/rides/${id}`);
  let booking: Booking, events: BookingEvent[];
  try {
    // Back from paying (or a bank check): make sure the payment is counted before showing the ride.
    if (query.paid || query.payment_intent)
      await api(`/bookings/${encodeURIComponent(id)}/payment/sync`, { method: "POST", body: {} }).catch(() => undefined);
    [booking, events] = await Promise.all([
      api<Booking>(`/bookings/${encodeURIComponent(id)}`),
      api<BookingEvent[]>(`/bookings/${encodeURIComponent(id)}/events`),
    ]);
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 400)) notFound();
    throw error;
  }
  const status = booking.status;
  const [tz, reports] = await Promise.all([
    viewerTimeZone(),
    // An unpaid booking isn't a ride yet; an older API has no reports.
    status === "PENDING" ? Promise.resolve([]) : api<SafetyReport[]>("/safety-reports/mine", { query: { bookingId: booking.id } }).catch(() => [] as SafetyReport[]),
  ]);
  // Only needed while the rider can still change the seats.
  const seatFeeCents = EDITABLE.includes(status) ? await getChildSeatFee() : 0;
  const cancelled = status === "CANCELLED";
  // Before pickup: how long the driver waits, and where to meet them at an airport.
  const airport = pickupAirport(booking.pickupAddress) ?? isAirportPickup(booking.pickupAddress);
  const terms = CANCELLABLE.includes(status)
    ? pickupTerms(await getPickupInfo(), { airport, from: booking.flightNumber ? "landing" : "pickup", viewer: "rider" })
    : null;
  const current: PathStatus = status === "CONFIRMED" ? "DRIVER_ASSIGNED" : onPath(status) ? status : status === "PAID" || status === "PAYMENT_PENDING" ? "COMPLETED" : "SEARCHING";
  const fare = booking.finalFareCents ?? booking.quotedFareCents;
  const carCover = absoluteMediaUrl(booking.vehicle?.photos?.[0]?.url);

  const finished = status === "COMPLETED" || status === "PAID" || status === "PAYMENT_PENDING";
  const online = booking.paymentMode !== null;
  const totals = paymentTotals(booking);
  const unpaid = status === "PENDING" && online;
  const shareable = SHAREABLE.includes(status) && !unpaid;
  const refundNote = online && CANCELLABLE.includes(status) && totals.net > 0
    ? (({ refund, keep, percent, freeUntil }) => keep > 0
      ? `You'll get ${money(refund)} back. ${money(keep)} (the ${percent}% cancellation fee) is kept because a driver has already accepted.`
      : `You'll get the full ${money(refund)} back to your card.${freeUntil && booking.driver ? ` Free until ${pickupWhen(freeUntil, booking.pickupLat, booking.pickupLng)}; after that, ${percent}% of the fare is kept.` : ""}`)(refundIfCancelled(booking))
    : undefined;
  const round = booking.tripType === "ROUND_TRIP";
  // Booked with a ride back (or this is one): the other ride of the trip.
  const linked = booking.returnRide ? { ride: booking.returnRide, kind: "back" as const } : booking.returnOf ? { ride: booking.returnOf, kind: "there" as const } : null;
  const linkedWhen = linked ? pickupWhen(linked.ride.scheduledAt, linked.ride.pickupLat, linked.ride.pickupLng) : "";
  const rideBack = booking.returnRide && CANCELLABLE.includes(booking.returnRide.status) ? { id: booking.returnRide.id, when: `${booking.returnRide.reference} · ${linkedWhen}` } : undefined;
  // Upcoming one-way rides with no ride back yet can book one.
  const canAddBack = booking.tripType === "ONE_WAY" && !linked && CANCELLABLE.includes(status) && !unpaid;
  const backError = typeof query.backError === "string" ? query.backError.slice(0, 200) : null;
  const zone = pickupZone(booking.pickupLat, booking.pickupLng);
  const pickupClock = clockAt(zone, new Date(booking.scheduledAt));
  const pickupTime = `${String(Math.floor(pickupClock.minutes / 60)).padStart(2, "0")}:${String(Math.floor(pickupClock.minutes % 60)).padStart(2, "0")}`;
  const rateable = finished && booking.driver !== null
    && (booking.rating || (booking.completedAt !== null && canStillRate(booking.completedAt)));
  // Each step reached so far, with the latest time the ride got there.
  const reached = PATH.indexOf(current);
  const steps: TrackerStep[] = PATH.map((key, i) => {
    const event = i <= reached || finished ? events.findLast((e) => e.toStatus === key) : undefined;
    return { key, label: STEP_LABEL[key], at: event ? stepTime(event.createdAt, tz) : undefined };
  });

  const trip = (
    <aside className={`h-fit space-y-4 rounded-2xl border bg-card p-5 text-sm md:order-none md:sticky md:top-28 print:border-0 print:p-0 ${finished || cancelled || unpaid ? "order-first" : ""}`}>
      {finished && (
        <div className="flex items-start justify-between gap-3 border-b pb-3">
          <div>
            <h2 className="text-lg font-semibold">Receipt</h2>
            <p className="font-mono text-xs text-muted-foreground">{booking.reference}</p>
          </div>
          <ReceiptText aria-hidden className="size-5 text-muted-foreground" />
        </div>
      )}
      <dl className="space-y-3">
        <div className="flex gap-3"><MapPin className="mt-0.5 size-4 shrink-0 text-brand-ink" /><div><dt className="text-xs text-muted-foreground">Pickup</dt><dd>{booking.pickupAddress}</dd></div></div>
        <div className="flex gap-3"><Navigation className="mt-0.5 size-4 shrink-0 text-brand-ink" /><div><dt className="text-xs text-muted-foreground">Destination</dt><dd>{booking.dropoffAddress}</dd></div></div>
        <div className="flex gap-3"><CalendarDays className="mt-0.5 size-4 shrink-0 text-brand-ink" /><div><dt className="text-xs text-muted-foreground">{finished ? "Completed" : booking.timing === "IMMEDIATE" ? "Requested" : "Pickup time"}</dt><dd>{pickupWhen(finished && booking.completedAt ? booking.completedAt : booking.timing === "IMMEDIATE" ? booking.createdAt : booking.scheduledAt, booking.pickupLat, booking.pickupLng)}</dd></div></div>
        {(booking.flightNumber || isAirportPickup(booking.pickupAddress)) && (
          <FlightField bookingId={booking.id} flightNumber={booking.flightNumber ?? null} editable={FLIGHT_EDITABLE.includes(status)} />
        )}
        {terms && <PickupTerms {...terms} />}
        {booking.passengerName && (
          <div className="flex gap-3"><UserRound className="mt-0.5 size-4 shrink-0 text-brand-ink" /><div><dt className="text-xs text-muted-foreground">Passenger</dt><dd>{booking.passengerName}{booking.passengerPhone && <> · <a href={`tel:${booking.passengerPhone}`} className="underline underline-offset-4">{booking.passengerPhone}</a></>}</dd></div></div>
        )}
      </dl>
      <dl className="space-y-1.5 border-t pt-3">
        <Row label="Vehicle class" value={`${booking.category.name}${round ? " · round trip" : ""}`} />
        {finished && booking.driver && <Row label="Driver" value={booking.driver.user.name} />}
        {finished && booking.vehicle && <Row label="Vehicle" value={`${booking.vehicle.color} ${booking.vehicle.make} ${booking.vehicle.model} · ${booking.vehicle.licensePlate}`} />}
        {booking.tripType === "HOURLY" && booking.hours
          ? <Row label="Booked for" value={`${booking.hours} ${booking.hours === 1 ? "hour" : "hours"}, by the hour`} />
          : <Row label="Distance" value={`${miles(booking.distanceKm)} · about ${duration(booking.durationMinutes)}${round ? " each way" : ""}`} />}
        <Row label="Passengers" value={String(booking.passengers)} />
        {seatsLabel(booking) && <Row label="Child seats" value={seatsLabel(booking)} />}
      </dl>
      <dl className="space-y-1.5 border-t pt-3">
        {finished && booking.finalFareCents !== null && booking.finalFareCents !== booking.quotedFareCents && <Row label="Upfront price" value={money(booking.quotedFareCents)} />}
        <div className="flex items-baseline justify-between gap-4">
          <dt className="font-medium">{booking.finalFareCents !== null ? "Total fare" : "Upfront price"}</dt>
          <dd className="text-lg font-semibold">{money(fare)}</dd>
        </div>
      </dl>
      {online && (totals.paid > 0 || totals.tip > 0) && (
        <dl className="space-y-1.5 border-t pt-3">
          {totals.advance > 0 && <Row label={booking.paymentMode === "DEPOSIT" ? `Deposit paid (${booking.depositPercent}%)` : "Paid when booking"} value={money(totals.advance)} />}
          {totals.balance > 0 && <Row label="Balance paid after the ride" value={money(totals.balance)} />}
          {totals.refunded > 0 && <Row label="Refunded to your card" value={`−${money(totals.refunded)}`} />}
          {totals.tip > 0 && <Row label={`Tip for ${booking.driver?.user.name.split(" ")[0] ?? "your driver"}`} value={money(totals.tip)} />}
        </dl>
      )}
      <p className="text-xs text-muted-foreground">
        {!online
          ? finished ? "This fare is settled with your driver." : !cancelled && "You pay your driver after the ride. Nothing is charged through the site."
          : unpaid ? `${money(booking.amountDueNowCents ?? fare)} is due now to confirm this ride.`
          : cancelled ? (totals.refunded > 0 ? "Refunds reach your card in 5–10 business days." : null)
          : status === "PAYMENT_PENDING" ? `${money(totals.due)} of the fare is still to pay.`
          : finished ? "Paid by card through Rezerve."
          : booking.paymentMode === "DEPOSIT" ? `The remaining ${money(totals.due)} goes on the same card when the ride ends.`
          : "Paid in full. Nothing more is charged after the ride."}
      </p>
      {booking.cancelReason && <p className="border-t pt-3 text-muted-foreground">Reason: {booking.cancelReason}</p>}
      {finished && (
        <div className="grid gap-2 print:hidden">
          <a href={`/rides/${booking.id}/receipt`} className={buttonVariants({ className: "w-full" })}>
            <Download aria-hidden className="size-4" /> Download receipt (PDF)
          </a>
          <PrintReceipt />
        </div>
      )}
    </aside>
  );

  return (
    <LiveRide bookingId={booking.id} status={status} location={booking.driverLocation}>
    {(query.booked || query.paid || query.payment_intent) && !unpaid && !cancelled && (
      <TrackBooked bookingId={booking.id} fareCents={booking.quotedFareCents} trip={booking.tripType} />
    )}
    <div className="mx-auto max-w-site space-y-6 px-4 py-6 md:space-y-8 md:py-10">
      <div className="flex items-start gap-3">
        {unpaid ? <CreditCard className="mt-0.5 size-8 shrink-0 text-amber-500 md:size-9" /> : cancelled ? <XCircle className="mt-0.5 size-8 shrink-0 text-muted-foreground md:size-9" /> : <CheckCircle2 className="mt-0.5 size-8 shrink-0 text-emerald-500 md:size-9" />}
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">{cancelled ? "Ride cancelled" : status === "SEARCHING" ? "Booking received" : BOOKING_STATUS[status]}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            <span className="font-mono">{booking.reference}</span> · {booking.category.name} · {pickupWhen(booking.scheduledAt, booking.pickupLat, booking.pickupLng)}
          </p>
        </div>
      </div>

      {backError && !cancelled && (
        <div role="alert" className="flex flex-col gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm sm:flex-row sm:items-center sm:justify-between">
          <p><span className="font-medium">Your ride is booked, but we couldn&apos;t book the ride back.</span> <span className="text-muted-foreground">{backError}</span></p>
          <Link href={againHref(booking, true)} className={buttonVariants({ variant: "outline", className: "shrink-0" })}><ArrowLeftRight aria-hidden className="size-4" /> Book a ride back</Link>
        </div>
      )}

      {/* Phones: live status comes first during a ride; the receipt (or payment) first once it's over. Desktop: the trip sits in the right-hand column. */}
      <div className="flex flex-col gap-6 *:min-w-0 md:grid md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] md:items-start">
        <div className="contents *:min-w-0 md:flex md:flex-col md:gap-6 print:hidden">
          {unpaid && STRIPE_KEY && (
            <FinishPayment
              bookingId={booking.id} kind="advance" amountCents={booking.amountDueNowCents ?? fare}
              note={booking.paymentMode === "DEPOSIT" ? `A ${booking.depositPercent}% deposit confirms your ride; the rest goes on the same card when it ends. Unpaid bookings are released after 30 minutes.` : "Your ride goes to drivers as soon as it's paid. Unpaid bookings are released after 30 minutes."}
            />
          )}
          {status === "PAYMENT_PENDING" && online && STRIPE_KEY && (
            <FinishPayment bookingId={booking.id} kind="balance" amountCents={Math.max(50, totals.due)} note="We couldn't charge your saved card for the rest of the fare. Please pay it here." />
          )}
          {finished && online && STRIPE_KEY && booking.driver && !booking.tip && (
            <TipDriver bookingId={booking.id} driverName={booking.driver.user.name} fareCents={fare} />
          )}
          {rateable && booking.driver && <RateRide id={booking.id} driverName={booking.driver.user.name} rating={booking.rating} />}
          {!cancelled && !unpaid && (
            <RideTracker
              steps={steps} current={PATH.indexOf(current)} done={finished}
              driverName={booking.driver?.user.name} plate={booking.vehicle?.licensePlate}
              waiting={noDriverYet(booking, pickupWhen(booking.scheduledAt, booking.pickupLat, booking.pickupLng))}
            />
          )}

          {(status === "DRIVER_EN_ROUTE" || status === "DRIVER_ARRIVED" || status === "IN_PROGRESS") && (
            <LiveDriverMap
              status={status} driverName={booking.driver?.user.name}
              pickup={{ lat: booking.pickupLat, lng: booking.pickupLng }}
              dropoff={booking.tripType === "HOURLY" ? undefined : { lat: booking.dropoffLat, lng: booking.dropoffLng }}
            />
          )}

          {linked && <LinkedRideCard ride={linked.ride} kind={linked.kind} when={linkedWhen} />}

          <div className="rounded-2xl border bg-card p-5 md:p-6">
            <h2 className="mb-4 text-lg font-semibold">Your driver and vehicle</h2>
            {booking.driver && booking.vehicle ? (
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="grid size-11 shrink-0 place-items-center rounded-full bg-muted"><UserRound className="size-5" /></span>
                  <div className="min-w-0"><p className="truncate font-medium">{booking.driver.user.name}</p><p className="truncate text-sm text-muted-foreground">{booking.provider?.displayName}</p></div>
                </div>
                <div className="flex min-w-0 items-center gap-3">
                  <span className="grid size-11 shrink-0 place-items-center rounded-full bg-muted"><CarFront className="size-5" /></span>
                  <div className="min-w-0"><p className="truncate font-medium">{booking.vehicle.color} {booking.vehicle.make} {booking.vehicle.model}</p><p className="font-mono text-sm text-muted-foreground">{booking.vehicle.licensePlate}</p></div>
                </div>
                {carCover && (
                  <div className="relative aspect-[16/9] overflow-hidden rounded-xl bg-muted sm:col-span-2 sm:max-w-md">
                    <VehiclePhoto src={carCover} alt={`Your car: ${booking.vehicle.color} ${booking.vehicle.make} ${booking.vehicle.model}`} sizes="(min-width: 640px) 28rem, 100vw" />
                  </div>
                )}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">{cancelled ? "No driver was assigned." : "You'll see your driver's name, car and plate here once a driver accepts."}</p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {EDITABLE.includes(status) && (
              <ChangeBooking
                id={booking.id} zone={zoneName(zone, new Date(booking.scheduledAt))} notes={booking.notes}
                passengerName={booking.passengerName ?? null} passengerPhone={booking.passengerPhone ?? null}
                passengers={booking.passengers} seatFeeCents={seatFeeCents}
                seats={{ infantSeats: booking.infantSeats ?? 0, toddlerSeats: booking.toddlerSeats ?? 0, boosterSeats: booking.boosterSeats ?? 0 }}
                {...(booking.timing === "SCHEDULED" ? { date: pickupClock.date, time: pickupTime } : {})}
              />
            )}
            {shareable && <ShareTrip id={booking.id} />}
            {shareable && booking.timing === "SCHEDULED" && status !== "IN_PROGRESS" && (
              <AddToCalendar
                id={booking.id} reference={booking.reference} start={booking.scheduledAt}
                minutes={booking.tripType === "HOURLY" && booking.hours ? booking.hours * 60 : booking.durationMinutes * (round ? 2 : 1)}
                pickup={booking.pickupAddress} dropoff={booking.tripType === "HOURLY" ? booking.pickupAddress : booking.dropoffAddress}
                url={`${SITE_URL}/rides/${booking.id}`}
              />
            )}
            {canAddBack && <Link href={againHref(booking, true)} className={buttonVariants({ variant: "outline" })}><ArrowLeftRight aria-hidden className="size-4" /> Book a ride back</Link>}
            {CANCELLABLE.includes(status) && <CancelBooking id={booking.id} refundNote={refundNote} rideBack={rideBack} />}
            {(finished || cancelled) && (
              <>
                <Link href={againHref(booking, false)} className={buttonVariants()}><Repeat2 aria-hidden className="size-4" /> Book again</Link>
                {booking.tripType === "ONE_WAY" && <Link href={againHref(booking, true)} className={buttonVariants({ variant: "outline" })}><ArrowLeftRight aria-hidden className="size-4" /> Return trip</Link>}
              </>
            )}
            <Link href="/dashboard/customer?view=rides" className={buttonVariants({ variant: "outline" })}>All my rides</Link>
            <Link href="/safety" className="inline-flex h-10 items-center gap-1.5 px-2 text-sm text-muted-foreground hover:text-foreground"><ShieldAlert className="size-4" /> Safety</Link>
          </div>

          {status !== "PENDING" && <ReportProblem bookingId={booking.id} as="rider" reports={reports} tz={tz} />}

          {events.length > 0 && (
            <div className="rounded-2xl border bg-card p-5 md:p-6">
              <h2 className="mb-3 text-lg font-semibold">History</h2>
              <ul className="divide-y text-sm">
                {events.map((e) => (
                  <li key={e.id} className="flex flex-col gap-0.5 py-2.5 sm:flex-row sm:justify-between sm:gap-4">
                    <span>{BOOKING_STATUS[e.toStatus]}{e.note ? <span className="text-muted-foreground"> · {e.note}</span> : null}</span>
                    <span className="shrink-0 text-xs text-muted-foreground sm:text-sm">{when(e.createdAt, tz)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {trip}
      </div>
    </div>
    </LiveRide>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="shrink-0 text-muted-foreground">{label}</dt>
      <dd className="min-w-0 text-right">{value}</dd>
    </div>
  );
}

export default function RidePage({ params, searchParams }: PageProps<"/rides/[id]">) {
  return (
    <Suspense fallback={<BookingSkeleton />}>
      <RideContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}

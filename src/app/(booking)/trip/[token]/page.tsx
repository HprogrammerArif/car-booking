import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { CalendarDays, CarFront, Link2Off, MapPin, Navigation, UserRound } from "lucide-react";
import { BookingSkeleton } from "@/components/booking/booking-skeleton";
import { AutoRefresh } from "@/components/booking/trip-tools";
import { LiveDriverMap } from "@/components/booking/live-driver-map";
import { buttonVariants } from "@/components/ui/button";
import { api, ApiError } from "@/lib/api/server";
import type { BookingStatus, DriverLocation } from "@/lib/api/types";
import { pickupWhen, pickupZone } from "@/lib/pickup-time";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Shared trip", robots: { index: false, follow: false } };

/** What the API shows about a ride to whoever has its link: first names, the car, the route. No contact details. */
type SharedTrip = {
  reference: string;
  status: BookingStatus;
  timing: "IMMEDIATE" | "SCHEDULED";
  tripType: "ONE_WAY" | "ROUND_TRIP" | "HOURLY";
  hours: number | null;
  scheduledAt: string;
  /** When it was booked. Older API: missing. */
  requestedAt?: string;
  pickupAddress: string;
  dropoffAddress: string;
  pickupLat: number;
  pickupLng: number;
  updatedAt: string;
  completedAt: string | null;
  cancelledAt: string | null;
  rider: string | null;
  category: string;
  driver: string | null;
  vehicle: { make: string; model: string; color: string; licensePlate: string } | null;
  /** The car on the map while the driver is on the way or on the ride (newer API). */
  driverLocation?: DriverLocation | null;
  dropoffLat?: number;
  dropoffLng?: number;
};

const STEPS = ["Booked", "Driver confirmed", "On the way", "At pickup", "Riding", "Arrived"] as const;
/** Where the ride is on the steps above, and how it reads to someone following it. */
function progress(t: SharedTrip): { step: number; title: string } {
  const who = t.rider ?? "The rider";
  const driver = t.driver ?? "The driver";
  switch (t.status) {
    case "DRIVER_ASSIGNED": case "CONFIRMED": return { step: 1, title: `${driver} is confirmed for ${who}'s ride` };
    case "DRIVER_EN_ROUTE": return { step: 2, title: `${driver} is on the way to the pickup` };
    case "DRIVER_ARRIVED": return { step: 3, title: `${driver} is at the pickup` };
    case "IN_PROGRESS": return { step: 4, title: `${who} is on the way` };
    case "COMPLETED": case "PAID": case "PAYMENT_PENDING": case "REFUNDED": case "DISPUTED": return { step: 5, title: `${who} has arrived` };
    case "CANCELLED": return { step: -1, title: "This ride was cancelled" };
    default: return { step: 0, title: `${who}'s ride is booked` };
  }
}

const time = (iso: string, lat: number, lng: number) =>
  new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: pickupZone(lat, lng) });

async function TripContent({ params }: Pick<PageProps<"/trip/[token]">, "params">) {
  const { token } = await params;
  await connection();
  let t: SharedTrip;
  try {
    t = await api<SharedTrip>(`/trips/${encodeURIComponent(token)}`, { auth: false });
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 400)) return <Expired />;
    throw error;
  }
  const { step, title } = progress(t);
  const live = step >= 0 && step < 5;
  // On the way or on the ride: the car moves on the map, so check more often.
  const moving = t.status === "DRIVER_EN_ROUTE" || t.status === "DRIVER_ARRIVED" || t.status === "IN_PROGRESS";
  const hourly = t.tripType === "HOURLY";

  return (
    <div className="mx-auto max-w-xl space-y-5 px-4 py-6 md:py-10">
      <AutoRefresh everyMs={moving ? 10_000 : 30_000} on={live} />
      <div className="space-y-1.5">
        <p className="text-sm text-muted-foreground">Shared trip · {t.reference}</p>
        <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">{title}</h1>
        <p className="text-sm text-muted-foreground">
          {live ? `Updates on its own. Last change at ${time(t.updatedAt, t.pickupLat, t.pickupLng)}.` : t.completedAt ? `Arrived at ${time(t.completedAt, t.pickupLat, t.pickupLng)}.` : null}
        </p>
      </div>

      {step >= 0 && (
        <ol aria-label="Ride progress" className="grid grid-cols-6 gap-1.5">
          {STEPS.map((label, i) => (
            <li key={label} aria-current={i === step ? "step" : undefined}>
              <span aria-hidden className={cn("block h-1.5 rounded-full", i <= step ? "bg-primary" : "bg-foreground/10")} />
              <span className={cn("mt-1.5 block text-[11px] leading-tight", i === step ? "font-medium text-foreground" : "text-muted-foreground")}>{label}</span>
            </li>
          ))}
        </ol>
      )}

      {moving && (
        <LiveDriverMap
          status={t.status} driverName={t.driver} viewer="guest" location={t.driverLocation ?? null}
          pickup={{ lat: t.pickupLat, lng: t.pickupLng }}
          dropoff={hourly || t.dropoffLat === undefined || t.dropoffLng === undefined ? undefined : { lat: t.dropoffLat, lng: t.dropoffLng }}
        />
      )}

      <section className="space-y-4 rounded-2xl border bg-card p-5 text-sm">
        <dl className="space-y-3">
          <div className="flex gap-3"><MapPin aria-hidden className="mt-0.5 size-4 shrink-0 text-brand-ink" /><div><dt className="text-xs text-muted-foreground">Pickup</dt><dd>{t.pickupAddress}</dd></div></div>
          <div className="flex gap-3"><Navigation aria-hidden className="mt-0.5 size-4 shrink-0 text-brand-ink" /><div><dt className="text-xs text-muted-foreground">{hourly ? "Then" : "Destination"}</dt><dd>{hourly ? `By the hour${t.hours ? ` for ${t.hours} ${t.hours === 1 ? "hour" : "hours"}` : ""}` : t.dropoffAddress}</dd></div></div>
          <div className="flex gap-3"><CalendarDays aria-hidden className="mt-0.5 size-4 shrink-0 text-brand-ink" /><div><dt className="text-xs text-muted-foreground">{t.timing === "IMMEDIATE" ? "Requested" : "Pickup time"}</dt><dd>{pickupWhen(t.timing === "IMMEDIATE" ? t.requestedAt ?? t.scheduledAt : t.scheduledAt, t.pickupLat, t.pickupLng)}</dd></div></div>
        </dl>
        <dl className="grid gap-3 border-t pt-4 sm:grid-cols-2">
          <div className="flex gap-3"><UserRound aria-hidden className="mt-0.5 size-4 shrink-0 text-brand-ink" /><div><dt className="text-xs text-muted-foreground">Driver</dt><dd>{t.driver ?? "Not assigned yet"}</dd></div></div>
          <div className="flex gap-3">
            <CarFront aria-hidden className="mt-0.5 size-4 shrink-0 text-brand-ink" />
            <div>
              <dt className="text-xs text-muted-foreground">Car</dt>
              <dd>{t.vehicle ? <>{t.vehicle.color} {t.vehicle.make} {t.vehicle.model} <span className="ml-1 rounded-md border border-foreground/15 px-1.5 py-0.5 text-xs font-semibold tracking-wider">{t.vehicle.licensePlate}</span></> : `${t.category} class`}</dd>
            </div>
          </div>
        </dl>
      </section>

      <p className="text-xs text-muted-foreground">
        {t.rider ?? "The rider"} shared this link with you. It shows the ride&apos;s progress only, and stops working 12 hours after the ride ends.
      </p>
    </div>
  );
}

function Expired() {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-4 px-4 py-16 text-center">
      <span className="grid size-12 place-items-center rounded-full bg-muted"><Link2Off aria-hidden className="size-5" /></span>
      <h1 className="text-xl font-semibold tracking-tight">This trip link has ended</h1>
      <p className="text-sm text-muted-foreground">Shared links stop working 12 hours after the ride ends. Ask the rider for a new one if the ride is still on.</p>
      <Link href="/" className={buttonVariants({ variant: "outline" })}>Go to Rezerve</Link>
    </div>
  );
}

export default function TripPage({ params }: PageProps<"/trip/[token]">) {
  return (
    <Suspense fallback={<BookingSkeleton />}>
      <TripContent params={params} />
    </Suspense>
  );
}

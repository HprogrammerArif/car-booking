import type { Metadata } from "next";
import { LoadingFrame } from "@/components/dashboard/dashboard-loading";
import { Suspense } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowLeft, Clock, Pencil } from "lucide-react";
import { StatusPill } from "@/components/dashboard/panel-view";
import { SectionView } from "@/components/dashboard/section-list";
import { api } from "@/lib/api/server";
import type { Booking, Page } from "@/lib/api/types";
import { fleetBookingRow, STATE_FILTER } from "@/lib/dashboards/rows";
import { viewerTimeZone } from "@/lib/time-zone";
import { VehiclePhoto } from "@/components/dashboard/vehicle-photo";
import { VehiclePhotos } from "@/components/dashboard/vehicle-photos";
import { absoluteMediaUrl } from "@/lib/catalog";
import { DashboardSubpage } from "@/components/dashboard/dashboard-shell";
import { loadOwnVehicle } from "@/components/dashboard/vehicle-data";
import { PROVIDER_NAV } from "@/lib/dashboards/load";
import { buttonVariants } from "@/components/ui/button";
import { requireRole } from "@/lib/auth/session";
import { papersDue } from "@/lib/dashboards/papers";
import { day, VEHICLE_STATUS } from "@/lib/format";
import { VEHICLE_CATEGORIES } from "@/lib/mock/vehicle-categories";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Vehicle details", robots: { index: false } };

/** Why a car can't be edited right now, if it can't. */
function editBlocked(status: string) {
  if (status === "SUSPENDED") return "This vehicle is suspended. Contact support to change its details.";
  if (status === "ON_TRIP") return "This vehicle is on a trip. Edit it once the ride is finished.";
  return null;
}

async function VehicleDetails({ params }: Pick<PageProps<"/dashboard/provider/vehicles/[id]">, "params">) {
  const { id } = await params;
  const user = await requireRole("provider", `/dashboard/provider/vehicles/${id}`);
  const [v, rides, tz] = await Promise.all([
    loadOwnVehicle(id),
    api<Page<Booking>>("/providers/me/bookings", { query: { vehicleId: id, limit: 20 } }).catch(() => null),
    viewerTimeZone(),
  ]);
  const look = VEHICLE_CATEGORIES.find((c) => c.id === v.categoryId);
  const due = papersDue(v);
  const blocked = editBlocked(v.status);
  const photos = (v.photos ?? []).map((p) => ({ id: p.id, src: absoluteMediaUrl(p.url)! }));
  const cover = photos[0];
  const rows: [string, string][] = [
    ["Vehicle class", v.category?.name ?? v.categoryId],
    ["License plate", `${v.licensePlate} (${v.registrationState})`],
    ["VIN", v.vin],
    ["Color", v.color],
    ["Passenger seats", String(v.passengerCapacity)],
    ["Luggage", `${v.luggageCapacity} bags`],
    ["Registration expires", day(v.registrationExpiresAt)],
    ["Insurance company", v.insuranceProvider],
    ["Policy number", v.insurancePolicyNumber],
    ["Insurance expires", day(v.insuranceExpiresAt)],
    ["Drivers assigned", String(v.assignments?.length ?? 0)],
  ];

  return (
    <DashboardSubpage user={user} nav={PROVIDER_NAV} active="fleet">
      <Link href="/dashboard/provider" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Back to fleet
      </Link>
      <div className="flex flex-col gap-5 rounded-2xl bg-card p-5 ring-1 ring-foreground/5 sm:flex-row sm:items-center">
        {(cover || look) && (
          <div className="relative aspect-[4/3] w-full shrink-0 overflow-hidden rounded-xl bg-muted sm:w-48">
            {cover
              ? <VehiclePhoto src={cover.src} alt={`${v.year} ${v.make} ${v.model}`} sizes="(min-width: 640px) 192px, 100vw" />
              : <VehiclePhoto src={look!.image} alt={`${look!.name} class: ${look!.imageAlt.toLowerCase()}`} sizes="(min-width: 640px) 192px, 100vw" />}
          </div>
        )}
        <div className="flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight">{v.year} {v.make} {v.model}</h1>
            <StatusPill label={VEHICLE_STATUS[v.status]} />
          </div>
          <p className="text-sm text-muted-foreground">{v.licensePlate} · {v.category?.name ?? v.categoryId}</p>
          {v.statusNote && <p className="text-sm"><span className="text-muted-foreground">Note from review:</span> {v.statusNote}</p>}
        </div>
        <div className="flex flex-col items-start gap-1.5 sm:items-end">
          {blocked ? (
            <span className={cn(buttonVariants(), "pointer-events-none opacity-50")} aria-disabled><Pencil className="size-4" />Edit details</span>
          ) : (
            <Link href={`/dashboard/provider/vehicles/${v.id}/edit`} className={buttonVariants()}><Pencil className="size-4" />Edit details</Link>
          )}
          {blocked && <p className="max-w-56 text-xs text-muted-foreground sm:text-right">{blocked}</p>}
        </div>
      </div>

      {v.status === "PENDING_VERIFICATION" && (
        <p role="status" className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm">
          <Clock className="mt-0.5 size-4 shrink-0" /> Waiting for admin review. This car can take rides again once it&apos;s approved.
        </p>
      )}
      {due && (
        <p role="alert" className={cn("flex items-start gap-2 rounded-xl border px-4 py-3 text-sm", due.expired ? "border-destructive/30 bg-destructive/5 text-destructive" : "border-amber-500/30 bg-amber-500/10")}>
          <AlertTriangle className="mt-0.5 size-4 shrink-0" /> {due.label}. Update the dates with Edit details.
        </p>
      )}

      <VehiclePhotos
        vehicleId={v.id} name={`${v.year} ${v.make} ${v.model}`} photos={photos}
        locked={v.status === "SUSPENDED" ? "This vehicle is suspended. Contact support to change its photos." : undefined}
      />

      <section className="rounded-2xl bg-card p-5 ring-1 ring-foreground/5">
        <h2 className="mb-4 text-[15px] font-semibold tracking-tight">Vehicle information</h2>
        <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
          {rows.map(([k, val]) => (
            <div key={k} className="border-b pb-3">
              <dt className="text-xs text-muted-foreground">{k}</dt>
              <dd className="mt-0.5 text-sm font-medium break-all">{val}</dd>
            </div>
          ))}
        </dl>
      </section>

      {rides && (
        <SectionView
          section={{
            title: "Ride history",
            rows: rides.items.map((b) => fleetBookingRow(b, tz)),
            empty: "This car hasn't taken a ride yet.",
            list: { source: "provider.bookings", nextCursor: rides.nextCursor, fixed: { vehicleId: v.id }, search: "Search by reference, rider, driver or place", filters: [STATE_FILTER], months: true },
          }}
        />
      )}
    </DashboardSubpage>
  );
}

export default function Page({ params }: PageProps<"/dashboard/provider/vehicles/[id]">) {
  return (
    <Suspense fallback={<LoadingFrame role="provider" active="fleet" />}>
      <VehicleDetails params={params} />
    </Suspense>
  );
}

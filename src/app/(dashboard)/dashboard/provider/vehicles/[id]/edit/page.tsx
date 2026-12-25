import type { Metadata } from "next";
import { LoadingFrame } from "@/components/dashboard/dashboard-loading";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import Link from "next/link";
import { AlertTriangle, ArrowLeft } from "lucide-react";
import { VehicleForm } from "@/components/dashboard/panel-forms";
import { DashboardSubpage } from "@/components/dashboard/dashboard-shell";
import { loadOwnVehicle } from "@/components/dashboard/vehicle-data";
import { PROVIDER_NAV } from "@/lib/dashboards/load";
import { api } from "@/lib/api/server";
import { requireRole } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Edit vehicle", robots: { index: false } };

type Category = { id: string; name: string; passengers: number };

async function EditVehicle({ params }: Pick<PageProps<"/dashboard/provider/vehicles/[id]/edit">, "params">) {
  const { id } = await params;
  const user = await requireRole("provider", `/dashboard/provider/vehicles/${id}/edit`);
  const [v, categories] = await Promise.all([loadOwnVehicle(id), api<Category[]>("/vehicle-categories", { auth: false })]);
  if (v.status === "SUSPENDED" || v.status === "ON_TRIP") redirect(`/dashboard/provider/vehicles/${id}`);
  const initial: Record<string, string> = {
    categoryId: v.categoryId, make: v.make, model: v.model, year: String(v.year), color: v.color, vin: v.vin,
    licensePlate: v.licensePlate, registrationState: v.registrationState, registrationExpiresAt: v.registrationExpiresAt.slice(0, 10),
    passengerCapacity: String(v.passengerCapacity), luggageCapacity: String(v.luggageCapacity),
    insuranceProvider: v.insuranceProvider, insurancePolicyNumber: v.insurancePolicyNumber, insuranceExpiresAt: v.insuranceExpiresAt.slice(0, 10),
  };
  return (
    <DashboardSubpage user={user} nav={PROVIDER_NAV} active="fleet">
      <Link href={`/dashboard/provider/vehicles/${id}`} className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Back to car
      </Link>
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Edit {v.year} {v.make} {v.model}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{v.licensePlate}</p>
      </div>
      <p role="note" className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm">
        <AlertTriangle className="mt-0.5 size-4 shrink-0" /> Saving sends this car to admin review. It won&apos;t take rides until it&apos;s approved again.
      </p>
      <VehicleForm vehicleId={v.id} initial={initial} categories={categories.map((c) => ({ id: c.id, name: c.name, passengers: c.passengers }))} />
    </DashboardSubpage>
  );
}

export default function Page({ params }: PageProps<"/dashboard/provider/vehicles/[id]/edit">) {
  return (
    <Suspense fallback={<LoadingFrame role="provider" active="fleet" />}>
      <EditVehicle params={params} />
    </Suspense>
  );
}

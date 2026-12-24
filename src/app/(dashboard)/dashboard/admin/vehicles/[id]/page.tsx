import type { Metadata } from "next";
import { Suspense } from "react";
import { VehicleRecordPage } from "@/components/dashboard/admin-record";

export const metadata: Metadata = { title: "Vehicle details", robots: { index: false } };

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<div aria-hidden className="h-dvh bg-background" />}>
      <VehicleRecordPage params={params} />
    </Suspense>
  );
}

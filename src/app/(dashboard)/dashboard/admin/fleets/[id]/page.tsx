import type { Metadata } from "next";
import { LoadingFrame } from "@/components/dashboard/dashboard-loading";
import { Suspense } from "react";
import { FleetRecordPage } from "@/components/dashboard/admin-record";

export const metadata: Metadata = { title: "Fleet details", robots: { index: false } };

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<LoadingFrame role="admin" active="people" />}>
      <FleetRecordPage params={params} />
    </Suspense>
  );
}

import type { Metadata } from "next";
import { LoadingFrame } from "@/components/dashboard/dashboard-loading";
import { Suspense } from "react";
import { RiderRecordPage } from "@/components/dashboard/admin-record";

export const metadata: Metadata = { title: "Rider details", robots: { index: false } };

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<LoadingFrame role="admin" active="riders" />}>
      <RiderRecordPage params={params} />
    </Suspense>
  );
}

import type { Metadata } from "next";
import { LoadingFrame } from "@/components/dashboard/dashboard-loading";
import { Suspense } from "react";
import { RidePage } from "@/components/dashboard/ride-page";

export const metadata: Metadata = { title: "Ride details", robots: { index: false } };

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<LoadingFrame role="provider" active="bookings" />}>
      <RidePage role="provider" params={params} />
    </Suspense>
  );
}

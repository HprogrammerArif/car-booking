import type { Metadata } from "next";
import { Suspense } from "react";
import { RidePage } from "@/components/dashboard/ride-page";

export const metadata: Metadata = { title: "Ride details", robots: { index: false } };

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<div aria-hidden className="h-dvh bg-background" />}>
      <RidePage role="provider" params={params} />
    </Suspense>
  );
}

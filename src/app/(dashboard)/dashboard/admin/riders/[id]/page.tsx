import type { Metadata } from "next";
import { Suspense } from "react";
import { RiderRecordPage } from "@/components/dashboard/admin-record";

export const metadata: Metadata = { title: "Rider details", robots: { index: false } };

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<div aria-hidden className="h-dvh bg-background" />}>
      <RiderRecordPage params={params} />
    </Suspense>
  );
}

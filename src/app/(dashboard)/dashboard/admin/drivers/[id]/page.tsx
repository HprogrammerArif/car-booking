import type { Metadata } from "next";
import { Suspense } from "react";
import { DriverRecordPage } from "@/components/dashboard/admin-record";

export const metadata: Metadata = { title: "Driver details", robots: { index: false } };

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<div aria-hidden className="h-dvh bg-background" />}>
      <DriverRecordPage params={params} />
    </Suspense>
  );
}

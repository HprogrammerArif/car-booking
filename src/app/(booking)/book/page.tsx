import type { Metadata } from "next";
import { Suspense } from "react";
import { BookingSkeleton } from "@/components/booking/booking-skeleton";
import { BookingStepper } from "@/components/booking/booking-stepper";
import { BookRideStep } from "@/components/booking/book-ride-step";
import { draftFromParams, draftToParams, paramsFromRecord } from "@/lib/booking";
import { getHourlyOptions } from "@/lib/booking-options";

export const metadata: Metadata = { title: "Book a ride" };

async function BookPageContent({ searchParams }: Pick<PageProps<"/book">, "searchParams">) {
  const [draft, hourly] = [draftFromParams(paramsFromRecord(await searchParams)), await getHourlyOptions()];
  return (
    <div className="mx-auto max-w-site space-y-6 px-4 py-6 md:space-y-8 md:py-10">
      <BookingStepper current={1} />
      {/* Keyed so "Edit ride details" from a later step starts from that ride. */}
      <BookRideStep key={draftToParams(draft).toString()} initial={draft} hourly={hourly} />
    </div>
  );
}

export default function BookPage({ searchParams }: PageProps<"/book">) {
  return (
    <Suspense fallback={<BookingSkeleton />}>
      <BookPageContent searchParams={searchParams} />
    </Suspense>
  );
}

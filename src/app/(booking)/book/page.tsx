import type { Metadata } from "next";
import { Suspense } from "react";
import { BookingSkeleton } from "@/components/booking/booking-skeleton";
import { BookingStepper } from "@/components/booking/booking-stepper";
import { BookRideStep } from "@/components/booking/book-ride-step";
import { draftFromParams, draftToParams, paramsFromRecord } from "@/lib/booking";
import { getHourlyOptions } from "@/lib/booking-options";
import { api } from "@/lib/api/server";
import type { SavedPlace } from "@/lib/api/types";
import { getSessionUser } from "@/lib/auth/session";

/** A signed-in rider's saved places, offered first in the address boxes. */
async function savedPlaces(): Promise<SavedPlace[]> {
  const user = await getSessionUser();
  return user?.role === "customer" ? api<SavedPlace[]>("/me/places").catch(() => []) : [];
}

export const metadata: Metadata = { title: "Book a ride" };

async function BookPageContent({ searchParams }: Pick<PageProps<"/book">, "searchParams">) {
  const [draft, hourly, places] = [draftFromParams(paramsFromRecord(await searchParams)), await getHourlyOptions(), await savedPlaces()];
  return (
    <div className="mx-auto max-w-site space-y-6 px-4 py-6 md:space-y-8 md:py-10">
      <BookingStepper current={1} />
      {/* Keyed so "Edit ride details" from a later step starts from that ride. */}
      <BookRideStep key={draftToParams(draft).toString()} initial={draft} hourly={hourly} places={places} />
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

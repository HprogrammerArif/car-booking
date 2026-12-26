import type { Metadata } from "next";
import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Briefcase, CarFront, Users } from "lucide-react";
import { BookingSkeleton } from "@/components/booking/booking-skeleton";
import { BookingStepper } from "@/components/booking/booking-stepper";
import { BookingSummary } from "@/components/booking/booking-summary";
import { PendingDim, RideUpdateProvider } from "@/components/booking/ride-update";
import { TripNeeds } from "@/components/booking/trip-needs";
import { TripStrip } from "@/components/booking/trip-strip";
import { buttonVariants } from "@/components/ui/button";
import { ApiError } from "@/lib/api/server";
import type { QuoteResponse } from "@/lib/api/types";
import { draftFromParams, draftToParams, canPrice, paramsFromRecord } from "@/lib/booking";
import { getQuotes } from "@/lib/bookings/quotes";
import { getFleet } from "@/lib/catalog";
import { getChildSeatFee } from "@/lib/booking-options";
import { isLocalUrl } from "@/lib/catalog-shared";
import { money } from "@/lib/format";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Choose your vehicle" };

async function VehiclesPageContent({ searchParams }: Pick<PageProps<"/book/vehicles">, "searchParams">) {
  const draft = draftFromParams(paramsFromRecord(await searchParams));
  const edit = `/book?${draftToParams(draft).toString()}`;
  if (!canPrice(draft)) redirect(edit);

  // Each class's photo as the admin set it, so a newly added class shows its own.
  const [fleet, seatFeeCents] = await Promise.all([getFleet(), getChildSeatFee()]);
  const seats = { infantSeats: draft.infantSeats ?? 0, toddlerSeats: draft.toddlerSeats ?? 0, boosterSeats: draft.boosterSeats ?? 0 };
  let priced: QuoteResponse | null = null;
  let problem: string | null = null;
  try {
    priced = await getQuotes(draft);
  } catch (error) {
    problem = error instanceof ApiError && error.status < 500 ? error.message : "We couldn't price this ride right now. Please try again in a moment.";
  }

  // A class picked earlier (e.g. "Book Luxury" on the home page) is shown first.
  const quotes = priced
    ? [...priced.quotes.filter((q) => q.categoryId === draft.categoryId), ...priced.quotes.filter((q) => q.categoryId !== draft.categoryId)]
    : [];

  return (
    <div className="mx-auto max-w-site space-y-6 px-4 py-6 md:space-y-8 md:py-10">
      <BookingStepper current={2} />
      <RideUpdateProvider query={draftToParams(draft).toString()}>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-4">
          <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">Choose your vehicle</h1>
          <TripStrip draft={draft} editHref={edit} />
          <TripNeeds key={`${draft.passengers}-${draft.bags ?? 0}-${seats.infantSeats}${seats.toddlerSeats}${seats.boosterSeats}`} passengers={draft.passengers} bags={draft.bags ?? 0} seats={seats} seatFeeCents={seatFeeCents} />
          <PendingDim>
          {problem && <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-5 text-sm">{problem}</p>}
          {priced && quotes.length === 0 && <p className="rounded-xl border bg-card p-6 text-muted-foreground">No vehicle class fits {draft.passengers} {draft.passengers === 1 ? "passenger" : "passengers"} and {draft.bags ?? 0} {draft.bags === 1 ? "bag" : "bags"}. Try fewer bags, or split into two bookings.</p>}
          {quotes.map((q) => {
            const href = `/book/review?${draftToParams({ ...draft, categoryId: q.categoryId }).toString()}`;
            const picked = q.categoryId === draft.categoryId;
            const look = fleet.find((c) => c.id === q.categoryId);
            return (
              <div key={q.categoryId} className={cn("grid grid-cols-[6rem_minmax(0,1fr)] gap-x-4 gap-y-3 rounded-2xl border bg-card p-4 sm:flex sm:items-center sm:p-5", picked && "border-primary ring-2 ring-primary/30")}>
                {look ? (
                  <div className="relative aspect-[4/3] w-24 shrink-0 self-start overflow-hidden rounded-xl bg-muted sm:w-36 sm:self-center">
                    <Image src={look.image} alt={look.imageAlt ? `${q.categoryName} class: ${look.imageAlt.toLowerCase()}` : `${q.categoryName} class`} fill sizes="(min-width: 640px) 144px, 96px" unoptimized={isLocalUrl(look.image)} className="object-cover" />
                  </div>
                ) : (
                  <div className="grid aspect-[4/3] w-24 shrink-0 place-items-center self-start rounded-xl bg-primary/10 text-brand-ink sm:w-36 sm:self-center"><CarFront className="size-7" /></div>
                )}
                <div className="min-w-0 flex-1">
                  <h2 className="font-semibold">{q.categoryName}{picked && <span className="ml-2 inline-block whitespace-nowrap rounded-full bg-primary/15 px-2 py-0.5 text-xs font-medium">Your pick</span>}</h2>
                  <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1"><Users className="size-3.5" />{q.passengers} seats</span>
                    <span className="flex items-center gap-1"><Briefcase className="size-3.5" />{q.luggage} bags</span>
                  </p>
                  {look && <p className="mt-1.5 line-clamp-1 text-xs text-muted-foreground sm:line-clamp-none">e.g. {look.examples}</p>}
                </div>
                {/* Phones: price and Select get the card's full width, below the photo and details. */}
                <div className="col-span-2 flex items-center justify-between gap-4 sm:flex-col sm:items-end">
                  <span className="text-xl font-semibold">{money(q.fareCents)}</span>
                  <Link href={href} aria-label={`Select ${q.categoryName}, ${money(q.fareCents)}`} className={buttonVariants()}>Select</Link>
                </div>
              </div>
            );
          })}
          {priced && quotes.length > 0 && <p className="text-xs text-muted-foreground">Upfront prices from Rezerve for this route, held for 15 minutes.</p>}
          </PendingDim>
          <Link href={edit} className="inline-block text-sm text-muted-foreground underline underline-offset-4">Edit ride details</Link>
        </div>
        <BookingSummary draft={draft} route={priced?.route} editable />
      </div>
      </RideUpdateProvider>
    </div>
  );
}

export default function VehiclesPage({ searchParams }: PageProps<"/book/vehicles">) {
  return (
    <Suspense fallback={<BookingSkeleton />}>
      <VehiclesPageContent searchParams={searchParams} />
    </Suspense>
  );
}

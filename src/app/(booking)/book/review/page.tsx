import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BookingSkeleton } from "@/components/booking/booking-skeleton";
import { BookingStepper } from "@/components/booking/booking-stepper";
import { BookingSummary } from "@/components/booking/booking-summary";
import { ConfirmBookingForm } from "@/components/booking/confirm-booking-form";
import { TripStrip } from "@/components/booking/trip-strip";
import { buttonVariants } from "@/components/ui/button";
import { ApiError } from "@/lib/api/server";
import { getSessionUser } from "@/lib/auth/session";
import { canPrice, draftFromParams, draftToParams, paramsFromRecord } from "@/lib/booking";
import { getQuotes } from "@/lib/bookings/quotes";
import { quoteReturn } from "@/lib/bookings/return-quote";
import { payNowFor, paymentsOn } from "@/lib/payments";
import { getPaymentConfig } from "@/lib/payments-server";
import { isAirportPickup } from "@/lib/ride-extras";
import { getPickupInfo } from "@/lib/booking-options";
import { pickupAirport, pickupTerms } from "@/lib/pickup-info";

export const metadata: Metadata = { title: "Review & confirm" };

async function ReviewPageContent({ searchParams }: Pick<PageProps<"/book/review">, "searchParams">) {
  const draft = draftFromParams(paramsFromRecord(await searchParams));
  const query = draftToParams(draft).toString();
  // The trip without its ride back: names the trip for details saved while logging in.
  const tripKey = draftToParams({ ...draft, ret: undefined }).toString();
  if (!canPrice(draft) || !draft.categoryId) redirect(`/book?${query}`);
  // Anyone can review the trip and price. Guests are asked to log in (or sign up) only
  // when they press "Continue to payment", and come straight back here afterwards.
  const user = await getSessionUser();
  if (user && (user.role !== "customer" || !user.onboardingComplete)) redirect(user.path);
  const loginHref = user ? undefined : `/login?next=${encodeURIComponent(`/book/review?${query}`)}`;

  // A fresh price for the chosen class: quotes only last 15 minutes.
  let quote, route, heldForMs: number | undefined, problem: string | null = null;
  const config = await getPaymentConfig();
  try {
    const priced = await getQuotes(draft, draft.categoryId);
    quote = priced.quotes[0];
    route = priced.route;
    heldForMs = priced.heldForMs;
    if (!quote) problem = "That vehicle class can't take this ride. Please choose another.";
  } catch (error) {
    problem = error instanceof ApiError && error.status < 500 ? error.message : "We couldn't price this ride right now. Please try again in a moment.";
  }

  const airport = pickupAirport(draft.pickup, draft.pickupCode) ?? isAirportPickup(draft.pickup, draft.pickupCode);
  const terms = pickupTerms(await getPickupInfo(), { airport, from: airport ? "either" : "pickup", viewer: "rider" });
  const returnTrip = quote && route ? await quoteReturn(draft, { durationMinutes: route.durationMinutes, categoryId: draft.categoryId }) : null;
  const payOn = paymentsOn(config);

  return (
    <div className="mx-auto max-w-site space-y-6 px-4 py-6 md:space-y-8 md:py-10">
      <BookingStepper current={3} />
      <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">Review and confirm</h1>
      {/* Phones: the trip comes first and the confirm button is pinned to the bottom of the screen. */}
      <TripStrip draft={draft} editHref={`/book?${query}`} vehicleHref={`/book/vehicles?${query}`} />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        {!quote && (
          <div className="space-y-4 rounded-2xl border bg-card p-6 md:order-2">
            <p role="alert" className="text-sm">{problem}</p>
            <Link href={`/book/vehicles?${query}`} className={buttonVariants({ variant: "outline" })}>Choose another vehicle</Link>
          </div>
        )}
        <BookingSummary draft={draft} route={route} fare={quote ? { label: quote.categoryName, cents: quote.fareCents, breakdown: quote.breakdown } : undefined} />
        {quote && (
          <ConfirmBookingForm
            key={tripKey} tripKey={tripKey} draft={draft} airport={!!airport} pickupTerms={terms} loginHref={loginHref} heldForMs={heldForMs}
            quoteToken={quote.quoteToken} fareLabel={quote.categoryName} fareCents={quote.fareCents}
            pay={payOn ? payNowFor(quote.fareCents, config!) : null}
            returnTrip={returnTrip}
            returnPay={payOn && returnTrip?.quote ? payNowFor(returnTrip.quote.fareCents, config!) : null}
          />
        )}
      </div>
    </div>
  );
}

export default function ReviewPage({ searchParams }: PageProps<"/book/review">) {
  return (
    <Suspense fallback={<BookingSkeleton />}>
      <ReviewPageContent searchParams={searchParams} />
    </Suspense>
  );
}

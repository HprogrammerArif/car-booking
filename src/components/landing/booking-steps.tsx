"use client";

import { BookingWalkthrough } from "@/components/how-it-works/booking-walkthrough";
import { MaskLines } from "./reveal";

export function BookingSteps() {
  return (
    <section className="bg-background py-12 md:py-24 lg:py-32">
      <div className="mx-auto max-w-site px-4">
        <div className="mb-8 grid gap-6 md:mb-14 lg:grid-cols-2 lg:items-end lg:gap-16">
          <div>
            <p className="eyebrow mb-4 md:mb-5">How to book</p>
            <h2 className="display text-[2.5rem] md:text-6xl">
              <MaskLines lines={["Book a ride", <span key="b" className="text-muted-foreground">in four simple steps.</span>]} />
            </h2>
          </div>
          <p className="hidden max-w-lg text-muted-foreground md:block">
            Tell us where you&apos;re going, pick a vehicle, and a verified driver is confirmed. You pay securely by card when you book, in full or as a deposit.
          </p>
        </div>
        <BookingWalkthrough />
      </div>
    </section>
  );
}

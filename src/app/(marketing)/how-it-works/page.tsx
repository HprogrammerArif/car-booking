import type { Metadata } from "next";
import { BookingWalkthrough } from "@/components/how-it-works/booking-walkthrough";
import { FaqList } from "@/components/how-it-works/faq-list";
import { HowCta } from "@/components/how-it-works/how-cta";
import { HowHero } from "@/components/how-it-works/how-hero";
import { DriverJobMock, FleetTableMock, JoinSteps } from "@/components/how-it-works/join-steps";
import { PricingExplainer } from "@/components/how-it-works/pricing-explainer";
import { RideTimeline } from "@/components/how-it-works/ride-timeline";
import { SectionHead } from "@/components/how-it-works/section-head";
import { SectionNav } from "@/components/how-it-works/section-nav";
import { MotionProvider } from "@/components/landing/motion-provider";
import { getFleet } from "@/lib/catalog";

export const metadata: Metadata = {
  title: "How it works",
  description:
    "How Rezerve works for riders, drivers and fleets: upfront prices, verified drivers and vehicles, pay when you book, and a clear refund policy.",
};

const fare = (c: { id: string; name: string; baseFare: number; perKm: number }) => ({ id: c.id, name: c.name, baseFare: c.baseFare, perKm: c.perKm });

export default async function Page() {
  const fleet = await getFleet();
  const example = fleet.find((c) => c.id === "suv") ?? fleet[0];

  return (
    <MotionProvider>
      <HowHero />
      <SectionNav />

      <section id="riders" className="scroll-mt-32 py-14 sm:py-16 md:py-24 lg:py-32">
        <div className="mx-auto max-w-site px-4">
          <SectionHead
            eyebrow="For riders"
            lines={["Book a ride", "in four simple steps."]}
            intro="Choose where and when, pick a car at an upfront price, and pay by card. You see your driver before pickup."
          />
          <BookingWalkthrough />
        </div>
      </section>

      <section id="after" className="scroll-mt-32 border-t bg-muted/40 py-14 sm:py-16 md:py-24 lg:py-32">
        <div className="mx-auto max-w-site px-4">
          <SectionHead
            eyebrow="After you book"
            lines={["Always know", "what's happening."]}
            intro="Your ride page updates at every step, so you always know who's coming and when."
          />
          <RideTimeline />
        </div>
      </section>

      <PricingExplainer
        example={fare(example)}
        classes={fleet.map(fare)}
      />

      <JoinSteps
        id="drivers"
        eyebrow="For drivers"
        lines={["Drive on your terms.", "Verified first."]}
        intro="Get approved once, then choose the jobs that suit you. Every tip goes to you."
        steps={[
          { title: "Create your driver account", text: "Name, email, phone and a password. About a minute." },
          { title: "Upload your documents", text: "Your license (both sides), insurance and a selfie." },
          { title: "Get approved", text: "We check your documents, then a fleet or owner assigns you an approved car." },
          { title: "Accept jobs and get paid", text: "See the route, time and your pay before you accept. All tips are yours." },
        ]}
        cta={{ href: "/drivers/register", label: "Drive with us", note: "Takes a minute to start" }}
        visual={<DriverJobMock />}
      />

      <JoinSteps
        id="fleets"
        muted
        flip
        eyebrow="For fleets"
        lines={["Put your fleet", "to work."]}
        intro="Add your cars and drivers, then run rides, pay and paperwork from one dashboard."
        steps={[
          { title: "Register your company", text: "Business registration, tax documents and commercial insurance." },
          { title: "Add your vehicles", text: "Registration, insurance and inspection for each car. We track the expiry dates." },
          { title: "Invite drivers and set their pay", text: "Invite a driver, assign a car and choose their share of the fare." },
          { title: "Track rides and earnings", text: "See every ride and your share, with a heads-up before papers expire." },
        ]}
        cta={{ href: "/providers/register", label: "Register your fleet", note: "Every fleet is reviewed before its first ride" }}
        visual={<FleetTableMock />}
      />

      <FaqList />
      <HowCta />
    </MotionProvider>
  );
}

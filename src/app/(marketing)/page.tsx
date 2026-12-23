import { Suspense } from "react";
import { HeroDriveAction } from "@/components/layout/account-nav";
import { AirportPrices } from "@/components/landing/airport-prices";
import { CategoryRail } from "@/components/landing/category-rail";
import { FactMarquee } from "@/components/landing/fact-marquee";
import { FinalCta } from "@/components/landing/final-cta";
import { Hero } from "@/components/landing/hero";
import { BookingSteps } from "@/components/landing/booking-steps";
import { WhyDropoff } from "@/components/landing/why-dropoff";
import { MotionProvider } from "@/components/landing/motion-provider";
import { RideLifecycle } from "@/components/landing/ride-lifecycle";
import { SafetyChecklist } from "@/components/landing/safety-checklist";
import { ContactSupport } from "@/components/landing/contact-support";
import { BRAND } from "@/lib/config";
import {
  LIFECYCLE_STEPS, SAFETY_FEATURES, VERIFICATION_CHECKS,
} from "@/lib/mock/content";
import { getFleet } from "@/lib/catalog";
import { getTrustFacts } from "@/lib/site-content";
import { getFixedRoutes } from "@/lib/fixed-routes";
import { getHourlyOptions } from "@/lib/booking-options";

const safetyFeatures = SAFETY_FEATURES.map(({ title, text }) => ({ title, text }));

export default async function HomePage() {
  const [facts, fleet, fixedRoutes, hourly] = await Promise.all([getTrustFacts(), getFleet(), getFixedRoutes(), getHourlyOptions()]);
  return (
    <MotionProvider>
      <Hero
        brand={BRAND.name}
        hourly={hourly}
        driveAction={<Suspense fallback={<span aria-hidden className="h-12 w-48" />}><HeroDriveAction /></Suspense>}
      />
      <FactMarquee facts={facts} />
      <AirportPrices routes={fixedRoutes} />
      <RideLifecycle steps={LIFECYCLE_STEPS} />
      <CategoryRail categories={fleet} />
      <BookingSteps />
      <WhyDropoff />
      <SafetyChecklist groups={VERIFICATION_CHECKS} features={safetyFeatures} />
      {/*
        Reviews come back once real riders have rated completed rides (the sample
        ones were placeholders). The second booking form ("Ready to book") was
        dropped: the hero and the closing "Where to?" bar are the two ways to book.
      */}
      <ContactSupport />
      <FinalCta />
    </MotionProvider>
  );
}

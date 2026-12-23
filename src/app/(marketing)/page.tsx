import { FinalCta } from "@/components/landing/final-cta";
import { Hero } from "@/components/landing/hero";
import { Airports, Cars, DriverStrip, HowItWorks, Questions, Reasons } from "@/components/landing/home-sections";
import { MotionProvider } from "@/components/landing/motion-provider";
import { getHourlyOptions } from "@/lib/booking-options";
import { getFleet } from "@/lib/catalog";
import { getFixedRoutes } from "@/lib/fixed-routes";

/**
 * The homepage, for riders: book first, then the few things people check
 * before they pay (airports, how it works, the cars, why us, questions).
 * Driver and fleet details live on their own pages.
 */
export default async function HomePage() {
  const [fleet, fixedRoutes, hourly] = await Promise.all([getFleet(), getFixedRoutes(), getHourlyOptions()]);
  return (
    <MotionProvider>
      <Hero hourly={hourly} />
      <Airports routes={fixedRoutes} />
      <HowItWorks />
      <Cars cars={fleet} />
      <Reasons />
      <Questions />
      <FinalCta />
      <DriverStrip />
    </MotionProvider>
  );
}

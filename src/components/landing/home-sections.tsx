import Image from "next/image";
import Link from "next/link";
import { ArrowRight, BadgeCheck, Briefcase, ChevronDown, CircleDollarSign, MapPinned, Undo2, Users } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import type { FixedRoute } from "@/lib/api/types";
import { AIRPORTS } from "@/lib/airports";
import { isLocalUrl } from "@/lib/catalog-shared";
import { cn } from "@/lib/utils";
import type { VehicleCategory } from "@/types";
import { FixedPriceCards } from "./airport-prices";

/** A section's heading and one line under it. Left-aligned, so every section reads the same way. */
function Heading({ id, title, text }: { id: string; title: string; text?: string }) {
  return (
    <div className="mb-8 max-w-2xl md:mb-10">
      <h2 id={id} className="text-3xl font-semibold tracking-tight md:text-4xl">{title}</h2>
      {text && <p className="mt-3 text-muted-foreground md:text-lg">{text}</p>}
    </div>
  );
}

/**
 * The airports Rezerve picks up from: tap one to start booking from it. Fixed
 * prices, when admins have set any, sit right under them.
 */
export function Airports({ routes }: { routes: FixedRoute[] }) {
  return (
    <section aria-labelledby="airports" className="border-b py-14 md:py-20">
      <div className="mx-auto max-w-site px-4">
        <Heading id="airports" title="Pick up at your airport" text="Tap your airport to book. You can also start from any address." />
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {AIRPORTS.map((a) => (
            <li key={a.code}>
              <Link
                href={`/book?pickupCode=${a.code}`}
                className="group flex h-full flex-col rounded-2xl border bg-card px-4 py-4 outline-none transition-colors hover:border-foreground/30 focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <span className="flex items-center justify-between text-2xl font-semibold tracking-tight">
                  {a.code}
                  <ArrowRight aria-hidden className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-foreground" />
                </span>
                <span className="mt-1 text-sm text-muted-foreground">{a.city}</span>
              </Link>
            </li>
          ))}
        </ul>
        {routes.length > 0 && (
          <div className="mt-12">
            <h3 className="mb-1 text-xl font-semibold tracking-tight">Fixed airport prices</h3>
            <p className="mb-5 text-muted-foreground">The price you see is the price you pay, whatever the traffic.</p>
            <FixedPriceCards routes={routes} />
          </div>
        )}
      </div>
    </section>
  );
}

const STEPS = [
  { title: "Tell us where and when", text: "Choose your pickup, destination and time. You see the price for every car straight away." },
  { title: "Book, and meet your driver", text: "Pay by card to book. When a driver accepts, you see their name, car and plate." },
  { title: "Ride, then tip if you like", text: "Follow your ride live on your ride page. Your receipt is there when you arrive." },
];

/** How booking works: three steps, one line each. */
export function HowItWorks() {
  return (
    <section aria-labelledby="how-it-works" className="border-b bg-muted/40 py-14 md:py-20">
      <div className="mx-auto max-w-site px-4">
        <Heading id="how-it-works" title="How it works" />
        <ol className="grid gap-8 md:grid-cols-3 md:gap-10">
          {STEPS.map((s, i) => (
            <li key={s.title} className="flex gap-4 md:flex-col md:gap-5">
              <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-primary text-base font-semibold text-primary-foreground">{i + 1}</span>
              <div>
                <h3 className="text-lg font-semibold">{s.title}</h3>
                <p className="mt-1.5 text-muted-foreground">{s.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/** The cars to choose from: photo, size, and a button that books that class. */
export function Cars({ cars }: { cars: VehicleCategory[] }) {
  if (!cars.length) return null;
  return (
    <section aria-labelledby="cars" className="border-b py-14 md:py-20">
      <div className="mx-auto max-w-site px-4">
        <div className="flex flex-wrap items-end justify-between gap-x-6">
          <Heading id="cars" title="Choose your car" text="From an everyday sedan to a van for eight. Prices depend on your trip, and you see them before you book." />
          <Link href="/categories" className="mb-8 text-sm font-medium text-brand-ink hover:underline md:mb-10">Compare all cars</Link>
        </div>
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {cars.map((c) => (
            // Phones: a compact row (photo beside the details), so six cars don't fill the page. Larger screens: a card.
            <li key={c.id} className="flex overflow-hidden rounded-2xl border bg-card sm:flex-col">
              <div className="relative w-28 shrink-0 bg-muted sm:aspect-[16/10] sm:w-full">
                <Image src={c.image} alt={c.imageAlt} fill sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 112px" unoptimized={isLocalUrl(c.image)} className="object-cover" />
              </div>
              <div className="flex min-w-0 flex-1 flex-col p-4 sm:p-5">
                <h3 className="font-semibold sm:text-lg">{c.name}</h3>
                <p className="mt-1 flex gap-3 text-sm text-muted-foreground sm:gap-4">
                  <span className="flex items-center gap-1.5"><Users aria-hidden className="size-4" />{c.passengers} seats</span>
                  <span className="flex items-center gap-1.5"><Briefcase aria-hidden className="size-4" />{c.luggage} bags</span>
                </p>
                {c.examples && <p className="mt-2 hidden flex-1 text-sm text-muted-foreground sm:block">{c.examples}</p>}
                <Link href={`/book?categoryId=${c.id}`} className={cn(buttonVariants({ variant: "outline", size: "sm" }), "mt-3 w-fit rounded-full sm:mt-4 sm:h-9 sm:w-full")}>
                  Book {c.name}
                </Link>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

const REASONS = [
  { icon: CircleDollarSign, title: "One price, agreed upfront", text: "The price you see when you book is the price you pay. No surge, no meter." },
  { icon: BadgeCheck, title: "Drivers we've checked", text: "License, insurance and background are checked before anyone's first ride." },
  { icon: MapPinned, title: "Know who's coming", text: "See your driver's name, car and plate as soon as they accept, then follow the ride live." },
  { icon: Undo2, title: "Free to cancel", text: "Cancel before a driver accepts and you get every cent back." },
];

/** Why book with Rezerve: four reasons a rider cares about. */
export function Reasons() {
  return (
    <section aria-labelledby="reasons" className="border-b bg-muted/40 py-14 md:py-20">
      <div className="mx-auto max-w-site px-4">
        <Heading id="reasons" title="Why riders book with Rezerve" />
        <ul className="grid gap-x-12 gap-y-8 sm:grid-cols-2">
          {REASONS.map(({ icon: Icon, title, text }) => (
            <li key={title} className="flex gap-4">
              <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary/15 text-brand-ink"><Icon className="size-5" /></span>
              <div>
                <h3 className="font-semibold">{title}</h3>
                <p className="mt-1 text-muted-foreground">{text}</p>
              </div>
            </li>
          ))}
        </ul>
        <p className="mt-10 text-sm text-muted-foreground">
          How we check drivers and cars: <Link href="/safety" className="font-medium text-brand-ink hover:underline">Safety</Link>
        </p>
      </div>
    </section>
  );
}

const QUESTIONS = [
  { q: "When do I pay?", a: "When you book, by card. The price you see before booking is the price you pay." },
  { q: "Can I cancel?", a: "Yes. Cancel before a driver accepts and you get everything back. Refunds reach your card in 5 to 10 business days." },
  { q: "How do I find my driver at the airport?", a: "Wait at your terminal's pickup area. Your ride page shows your driver's name, car and plate once they accept. Check the plate before you get in." },
  { q: "Can I book for someone else?", a: "Yes. At checkout, tick \"I'm booking for someone else\" and add their name and mobile. Your driver gets them." },
  { q: "How do tips work?", a: "After the ride you can add a tip from your ride page. It's optional, and all of it goes to your driver." },
];

/** The questions riders ask before they book. Native disclosure, so it works without JavaScript. */
export function Questions() {
  return (
    <section aria-labelledby="questions" className="border-b py-14 md:py-20">
      <div className="mx-auto grid max-w-site gap-8 px-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] md:gap-16">
        <div>
          <h2 id="questions" className="text-3xl font-semibold tracking-tight md:text-4xl">Questions</h2>
          <p className="mt-3 text-muted-foreground">More answers in the <Link href="/help" className="font-medium text-brand-ink hover:underline">help center</Link>.</p>
        </div>
        <div className="divide-y border-y">
          {QUESTIONS.map((item) => (
            <details key={item.q} className="group">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring/50 [&::-webkit-details-marker]:hidden">
                {item.q}
                <ChevronDown aria-hidden className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
              </summary>
              <p className="pb-4 text-muted-foreground">{item.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

/** For drivers and fleets: one line and two ways in, so riders aren't sidetracked. */
export function DriverStrip() {
  return (
    <section aria-labelledby="drive" className="border-b">
      <div className="mx-auto flex max-w-site flex-col gap-4 px-4 py-10 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 id="drive" className="text-lg font-semibold">Drive or run a fleet?</h2>
          <p className="text-muted-foreground">Get verified once, then take rides when it suits you.</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link href="/drivers/register" className={cn(buttonVariants({ variant: "outline" }), "rounded-full")}>Drive with us</Link>
          <Link href="/providers/register" className={cn(buttonVariants({ variant: "outline" }), "rounded-full")}>Register your fleet</Link>
        </div>
      </div>
    </section>
  );
}

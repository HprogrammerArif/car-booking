import Link from "next/link";
import {
  ArrowRight, BadgeCheck, Building2, CarFront, Eye, HandCoins, Headset, MapPin, ReceiptText, RotateCcw, ShieldCheck, Tag, UserRound,
} from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { MaskLines, Reveal } from "@/components/landing/reveal";
import { SectionHead } from "@/components/how-it-works/section-head";
import { AIRPORTS } from "@/lib/airports";
import { cn } from "@/lib/utils";

const SECTION = "scroll-mt-32 py-14 sm:py-16 md:py-24 lg:py-32";

/* ---------- 01 Why we exist ---------- */

const PROMISES = [
  { icon: Tag, title: "Know the price", text: "An upfront fare for your trip and vehicle class before you pay. No surge, no meter." },
  { icon: UserRound, title: "Know your driver", text: "Their name, car and plate on your ride page as soon as they accept." },
  { icon: Eye, title: "Know where it's up to", text: "Your ride page updates live, from finding a driver to arrived." },
];

export function Mission() {
  return (
    <section className={SECTION}>
      <div className="mx-auto max-w-site px-4">
        <div className="grid gap-8 lg:grid-cols-2 lg:gap-16">
          <Reveal>
            <p className="eyebrow mb-4 md:mb-5">01 — Why we exist</p>
            <h2 className="display text-[2.25rem] md:text-5xl lg:text-6xl">
              <MaskLines lines={["Landing shouldn't", <span key="b" className="text-muted-foreground">be a gamble.</span>]} />
            </h2>
          </Reveal>
          <Reveal delay={0.08} className="space-y-4 text-muted-foreground md:text-lg lg:pt-12">
            <p>
              After a long flight, the last thing you need is a price that changes, a driver you know nothing about,
              or guessing where to meet.
            </p>
            <p>
              Rezerve was built to take the guesswork out of the ride from the airport. Every ride on Rezerve comes with three things:
            </p>
          </Reveal>
        </div>
        <ol className="mt-10 grid gap-3 md:mt-14 md:grid-cols-3 md:gap-4">
          {PROMISES.map((p, i) => (
            <li key={p.title}><Reveal delay={i * 0.06} className="flex h-full gap-4 rounded-2xl border bg-card p-5 md:flex-col md:p-7">
              <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-primary/15 text-brand-ink"><p.icon className="size-5" /></span>
              <div>
                <p className="font-mono text-xs text-muted-foreground">0{i + 1}</p>
                <h3 className="mt-1 text-lg font-semibold md:text-xl">{p.title}</h3>
                <p className="mt-1.5 text-sm text-muted-foreground md:text-base">{p.text}</p>
              </div>
            </Reveal></li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/* ---------- 02 How Rezerve works ---------- */

const PARTNERS = [
  {
    icon: UserRound, title: "Independent drivers & owners",
    text: "Drivers with their own car, and owners who put their vehicles to work with drivers they trust.",
    checks: ["License, both sides", "Insurance and a selfie", "Driving record and background check"],
  },
  {
    icon: Building2, title: "Fleet companies",
    text: "Limo and car-service companies that bring their vehicles and drivers onto Rezerve and manage them in one place.",
    checks: ["Business registration", "Tax documents", "Commercial insurance"],
  },
  {
    icon: CarFront, title: "Our own fleet",
    text: "Rezerve runs vehicles and drivers of its own too, so there's a verified option for every booking.",
    checks: ["The same driver checks", "The same vehicle checks", "No shortcuts for us"],
  },
];

export function Model() {
  return (
    <section className={cn(SECTION, "border-t bg-muted/40")}>
      <div className="mx-auto max-w-site px-4">
        <SectionHead
          eyebrow="02 — How Rezerve works"
          lines={["A marketplace,", "and a fleet."]}
          intro="Rides come from three kinds of partner. Whoever picks you up, they've been through the same checks, and every vehicle's registration, insurance and inspection are watched for expiry."
        />
        <div className="grid gap-3 md:grid-cols-3 md:gap-4">
          {PARTNERS.map((p, i) => (
            <Reveal key={p.title} delay={i * 0.06} className="flex flex-col rounded-3xl border bg-card p-5 md:p-7">
              <div className="flex items-center gap-3 md:flex-col md:items-start md:gap-5">
                <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-foreground text-background"><p.icon className="size-5" /></span>
                <h3 className="text-lg font-semibold leading-tight md:text-xl">{p.title}</h3>
              </div>
              <p className="mt-3 text-sm text-muted-foreground md:mt-3 md:text-base">{p.text}</p>
              <ul className="mt-5 space-y-2 border-t pt-5 text-sm md:mt-auto md:pt-5">
                {p.checks.map((c) => (
                  <li key={c} className="flex items-center gap-2"><BadgeCheck className="size-4 shrink-0 text-brand-ink" />{c}</li>
                ))}
              </ul>
            </Reveal>
          ))}
        </div>
        <Reveal className="mt-6 text-sm text-muted-foreground">
          See every check on our <Link href="/safety" className="font-medium text-brand-ink underline-offset-4 hover:underline">Safety page</Link>.
        </Reveal>
      </div>
    </section>
  );
}

/* ---------- 03 What we stand for ---------- */

const PRINCIPLES = [
  { icon: Tag, title: "Upfront pricing", text: "The price you see before you book is the price you pay. Prices don't surge with demand." },
  { icon: ShieldCheck, title: "Verified people", text: "No driver, vehicle or fleet takes a ride until our team has approved their documents." },
  { icon: HandCoins, title: "Fair to drivers", text: "Drivers see the pay for a job before they accept it, and 100% of tips go to them." },
  { icon: Eye, title: "Rides you can follow", text: "Every step of your ride shows up on your ride page as it happens, no refresh needed." },
  { icon: RotateCcw, title: "Honest refunds", text: "Cancel before a driver accepts and you get everything back. The ride page shows what you'll get first." },
  { icon: Headset, title: "People who help", text: "A support team that can look up your ride, sort out a payment or reach your driver." },
];

export function Principles() {
  return (
    <section className={cn(SECTION, "dark bg-background text-foreground")}>
      <div className="mx-auto max-w-site px-4">
        <SectionHead eyebrow="03 — What we stand for" lines={["Six promises", "we build around."]} />
        <ul className="grid gap-px overflow-hidden rounded-3xl border bg-border sm:grid-cols-2 lg:grid-cols-3">
          {PRINCIPLES.map((p, i) => (
            <li key={p.title} className="bg-background">
            <Reveal delay={(i % 3) * 0.05} className="flex h-full gap-4 p-5 md:p-8 lg:flex-col">
              <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-primary/15 text-primary"><p.icon className="size-5" /></span>
              <div>
                <h3 className="text-lg font-semibold">{p.title}</h3>
                <p className="mt-1.5 text-sm text-muted-foreground md:text-base">{p.text}</p>
              </div>
            </Reveal>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* ---------- 04 Where we ride ---------- */

export function Coverage() {
  return (
    <section className={SECTION}>
      <div className="mx-auto max-w-site px-4">
        <SectionHead
          eyebrow="04 — Where we ride"
          lines={["Picked up in SoCal.", "Dropped off anywhere."]}
          intro={`Rides start from ${AIRPORTS.length} Southern California airports, or from any address in the US. Your drop-off can be any address too: home, a hotel, the office or the next city.`}
        />
        <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
          {AIRPORTS.map((a, i) => (
            <li key={a.code}><Reveal delay={(i % 4) * 0.04} className="h-full rounded-2xl border bg-card p-4 md:p-5">
              <p className="font-mono text-2xl font-semibold tracking-tight md:text-3xl">{a.code}</p>
              <p className="mt-2 text-sm font-medium leading-snug">{a.name}</p>
              <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground"><MapPin className="size-3" />{a.city}</p>
            </Reveal></li>
          ))}
        </ul>
        <Reveal className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
          <Link href="/book" className={buttonVariants({ size: "lg", className: "h-12 rounded-full px-7 text-[15px]" })}>
            Get a price<ArrowRight className="size-4" />
          </Link>
          <p className="text-sm text-muted-foreground">Upfront price for every vehicle class in seconds.</p>
        </Reveal>
      </div>
    </section>
  );
}

/* ---------- Join us ---------- */

const PATHS = [
  { icon: ReceiptText, who: "Riders", title: "Book your airport ride", text: "Choose your airport, destination and vehicle, and pay a fixed price by card.", href: "/book", cta: "Book a ride" },
  { icon: UserRound, who: "Drivers", title: "Drive with Rezerve", text: "Apply with your license, insurance and a selfie. See the pay before you accept a job.", href: "/drivers/register", cta: "Apply to drive" },
  { icon: Building2, who: "Fleets", title: "Bring your fleet", text: "Register your company, add vehicles and drivers, and take bookings from one dashboard.", href: "/providers/register", cta: "Register your fleet" },
];

export function JoinUs() {
  return (
    <section className={cn(SECTION, "border-t bg-muted/40")}>
      <div className="mx-auto max-w-site px-4">
        <SectionHead eyebrow="Be part of it" lines={["However you ride,", "there's a place for you."]} />
        <div className="grid gap-3 md:grid-cols-3 md:gap-4">
          {PATHS.map((p, i) => (
            <Reveal key={p.who} delay={i * 0.06}>
              <Link href={p.href} className="group flex h-full flex-col rounded-3xl border bg-card p-5 transition-[border-color,box-shadow] hover:border-primary/50 hover:shadow-md md:p-7">
                <div className="flex items-center justify-between">
                  <span className="grid size-11 place-items-center rounded-2xl bg-primary/15 text-brand-ink"><p.icon className="size-5" /></span>
                  <span className="rounded-full border px-3 py-1 text-xs text-muted-foreground">{p.who}</span>
                </div>
                <h3 className="mt-5 text-xl font-semibold">{p.title}</h3>
                <p className="mt-2 text-sm text-muted-foreground md:text-base">{p.text}</p>
                <span className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-ink md:mt-auto md:pt-6">
                  {p.cta}<ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
                </span>
              </Link>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ---------- Closing CTA ---------- */

export function AboutCta() {
  return (
    <section className="dark relative isolate overflow-hidden bg-background py-20 text-center text-foreground md:py-28 lg:py-36">
      <div aria-hidden className="absolute left-1/2 top-1/2 -z-10 size-[36rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary/10 blur-[140px]" />
      <div className="mx-auto max-w-3xl px-4">
        <p className="eyebrow mb-5">Your next trip</p>
        <h2 className="display text-[2.75rem] md:text-7xl">
          <MaskLines lines={["Ready when", <span key="b" className="text-muted-foreground">you land.</span>]} />
        </h2>
        <p className="mx-auto mt-6 max-w-md text-muted-foreground">Book before you fly, with a fixed price and a verified driver.</p>
        <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Link href="/book" className={buttonVariants({ size: "lg", className: "h-12 w-full rounded-full px-7 text-[15px] sm:w-auto" })}>
            Book a ride<ArrowRight className="size-4" />
          </Link>
          <Link href="/contact" className={cn(buttonVariants({ variant: "outline", size: "lg" }), "h-12 w-full rounded-full px-6 text-[15px] sm:w-auto")}>
            Contact us
          </Link>
        </div>
      </div>
    </section>
  );
}

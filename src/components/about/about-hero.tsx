"use client";

import Image from "next/image";
import Link from "next/link";
import { motion } from "motion/react";
import { ArrowRight, BadgeCheck, CarFront, HandCoins, PlaneLanding } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { PhotoCredit } from "@/components/common/photo-credit";
import { EASE, MaskLines } from "@/components/landing/reveal";
import { AIRPORTS } from "@/lib/airports";
import { VEHICLE_CATEGORIES } from "@/lib/mock/vehicle-categories";
import { cn } from "@/lib/utils";

const pick = (id: string) => VEHICLE_CATEGORIES.find((c) => c.id === id)!;
const MAIN = pick("suv");
const SIDE = [pick("luxury"), pick("van")];

const FACTS = [
  { icon: PlaneLanding, label: `${AIRPORTS.length} SoCal airports` },
  { icon: CarFront, label: `${VEHICLE_CATEGORIES.length} vehicle classes` },
  { icon: HandCoins, label: "100% of tips to drivers" },
  { icon: BadgeCheck, label: "Every driver checked" },
];

export function AboutHero() {
  return (
    <section className="dark relative isolate overflow-hidden bg-background text-foreground">
      <div aria-hidden className="absolute -top-40 left-1/3 -z-10 size-[40rem] rounded-full bg-primary/10 blur-[140px]" />
      <div className="mx-auto grid max-w-site gap-10 px-4 pt-10 pb-14 sm:pt-14 md:pb-20 lg:grid-cols-[1.05fr_1fr] lg:items-center lg:gap-16 lg:pt-20 lg:pb-28">
        <div>
          <p className="eyebrow mb-4 sm:mb-5">About Rezerve</p>
          <h1 className="display text-[2.6rem] sm:text-6xl lg:text-7xl">
            <MaskLines lines={["Rides you can", "count on.", <span key="c" className="text-muted-foreground">From people</span>, <span key="d" className="text-muted-foreground">we&apos;ve checked.</span>]} />
          </h1>
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.35, ease: EASE }}>
            <p className="mt-6 max-w-xl text-muted-foreground md:text-lg">
              Rides from Southern California airports with drivers and cars we&apos;ve checked. You know the price before you book,
              and who&apos;s picking you up as soon as they accept.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link href="/book" className={buttonVariants({ size: "lg", className: "h-12 rounded-full px-7 text-[15px]" })}>
                Book a ride<ArrowRight className="size-4" />
              </Link>
              <Link href="/how-it-works" className={cn(buttonVariants({ variant: "outline", size: "lg" }), "h-12 rounded-full px-6 text-[15px]")}>
                How it works
              </Link>
            </div>
          </motion.div>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, delay: 0.2, ease: EASE }}
          className="grid grid-cols-3 gap-3 sm:grid-rows-2 sm:gap-4"
        >
          <figure className="relative col-span-3 aspect-[16/10] overflow-hidden rounded-3xl border sm:col-span-2 sm:row-span-2 sm:aspect-auto sm:min-h-80">
            <Image src={MAIN.image} alt={MAIN.imageAlt} fill priority sizes="(min-width:1024px) 34vw, (min-width:640px) 66vw, 100vw" className="object-cover" />
            <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent" />
            <figcaption className="absolute bottom-4 left-4 flex items-center gap-2 rounded-full bg-black/55 px-3 py-1.5 text-xs font-medium text-white backdrop-blur">
              <BadgeCheck className="size-4 text-primary" />Approved for dispatch
            </figcaption>
            <PhotoCredit credit={MAIN.photoCredit} className="right-3 top-3" />
          </figure>
          {SIDE.map((c) => (
            <figure key={c.id} className="relative hidden overflow-hidden rounded-3xl border sm:block">
              <Image src={c.image} alt={c.imageAlt} fill sizes="(min-width:1024px) 16vw, 33vw" className="object-cover" />
              <PhotoCredit credit={c.photoCredit} className="bottom-2 right-2 max-w-[90%] truncate px-2 py-0.5" />
            </figure>
          ))}
        </motion.div>
      </div>

      <div className="border-t">
        <ul className="mx-auto grid max-w-site grid-cols-2 px-4 lg:grid-cols-4">
          {FACTS.map((f, i) => (
            <li key={f.label} className={cn("flex items-center gap-2.5 py-4 text-[13px] leading-snug sm:gap-3 sm:py-5 sm:text-sm md:py-6 md:text-base", i % 2 && "border-l pl-4", i >= 2 && "border-t lg:border-t-0", i === 2 && "lg:border-l lg:pl-4")}>
              <f.icon className="size-5 shrink-0 text-primary" />
              <span className="font-medium">{f.label}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

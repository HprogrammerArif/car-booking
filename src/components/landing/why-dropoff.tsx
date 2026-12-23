"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useInView, useReducedMotion } from "motion/react";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { EASE, MaskLines } from "./reveal";

/** Shared clock: ticks every `ms` while the section is on screen. */
function useTick(active: boolean, ms = 2600) {
  const [t, setT] = useState(0);
  useEffect(() => {
    if (!active) return;
    const i = setInterval(() => setT((n) => n + 1), ms);
    return () => clearInterval(i);
  }, [active, ms]);
  return t;
}

type VisualProps = { tick: number; still: boolean };

const BENEFITS: { title: string; text: string; Visual: (p: VisualProps) => React.ReactNode }[] = [
  { title: "Fixed price, paid upfront", text: "See the price for every class before you book, and pay by card. Cancel before a driver accepts for a full refund.", Visual: EstimateVisual },
  { title: "Verified, every ride", text: "License, insurance and a selfie, reviewed by our team before anyone drives.", Visual: VerifyVisual },
  { title: "Real choice of rides", text: "Six classes, from economy to van, from independent drivers, local fleets and our own cars.", Visual: ChoiceVisual },
  { title: "Now or later", text: "Ride as soon as possible, or schedule ahead, one-way or round trip.", Visual: ToggleVisual },
  { title: "Book for someone else", text: "Booking for family or a guest? Your driver gets their name and number. Updates still come to you.", Visual: PassengerVisual },
  { title: "Fair to drivers", text: "Drivers and fleets keep 80% of each fare (before card fees), and 100% of your tip.", Visual: SplitVisual },
];

export function WhyDropoff() {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { margin: "-80px" });
  const still = !!useReducedMotion();
  const tick = useTick(inView && !still);

  return (
    <section className="dark relative isolate overflow-hidden bg-background py-12 text-foreground md:py-24 lg:py-32">
      <div className="mx-auto max-w-site px-4">
        <div className="mb-8 grid gap-6 md:mb-14 lg:grid-cols-2 lg:items-end lg:gap-16">
          <div>
            <p className="eyebrow mb-4 md:mb-5">04 — Why Rezerve</p>
            <h2 className="display text-[2.5rem] md:text-6xl">
              <MaskLines lines={["Why users", <span key="b" className="text-muted-foreground">choose Rezerve.</span>]} />
            </h2>
          </div>
          <p className="hidden max-w-lg text-muted-foreground md:block">
            One marketplace for independent drivers, local fleets and our own cars. Every ride follows the same rules: verified
            people, approved vehicles and a fixed price you see before you book.
          </p>
        </div>

        {/* Even cards: every picture sits in the same-sized panel, so titles and text line up across a row. */}
        <div ref={ref} className="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
          {BENEFITS.map(({ title, text, Visual }, i) => (
            <motion.div
              key={title}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-60px" }}
              transition={{ duration: 0.7, delay: (i % 3) * 0.08, ease: EASE }}
              className="flex flex-col rounded-2xl border bg-card/40 p-4 transition-colors duration-300 hover:border-primary/40 sm:p-5"
            >
              <div className="flex h-24 items-center justify-center overflow-hidden rounded-xl border border-white/5 bg-white/[0.03] px-4">
                <Visual tick={tick} still={still} />
              </div>
              <h3 className="mt-5 text-lg font-semibold tracking-tight sm:text-xl">{title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{text}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ───────────── micro-visuals ───────────── */

/** A passenger booked by someone else: the driver sees them; updates go to whoever booked. */
function PassengerVisual({ tick, still }: VisualProps) {
  const toYou = !still && tick % 2 === 1;
  return (
    <div className="flex w-full max-w-[280px] items-center gap-3">
      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary font-semibold text-primary-foreground">RD</span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">Rosa Diaz <span className="font-normal text-muted-foreground">· passenger</span></p>
        <AnimatePresence mode="wait" initial={false}>
          <motion.p
            key={toYou ? "you" : "driver"}
            initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.25 }}
            className="mt-0.5 flex items-center gap-1.5 font-mono text-[11px] text-muted-foreground"
          >
            <Check className="size-3 text-primary" strokeWidth={3} />
            {toYou ? "Ride updates go to you" : "Driver has her name and number"}
          </motion.p>
        </AnimatePresence>
      </div>
    </div>
  );
}

const CHECKS = ["Driver's license", "Insurance", "Selfie match", "Team review"];

function VerifyVisual({ tick, still }: VisualProps) {
  return (
    <ul key={still ? "s" : tick % 2} className="grid w-full max-w-[280px] grid-cols-2 gap-x-4 gap-y-1.5">
      {CHECKS.map((c, i) => (
        <li key={c} className="flex items-center gap-1.5 text-xs">
          <motion.span
            initial={still ? false : { scale: 0.4, backgroundColor: "var(--muted)" }}
            animate={{ scale: 1, backgroundColor: "var(--primary)" }}
            transition={{ duration: 0.35, delay: still ? 0 : 0.2 + i * 0.3, ease: EASE }}
            className="grid size-4 shrink-0 place-items-center rounded-full text-primary-foreground"
          >
            <Check className="size-2.5" strokeWidth={3.5} />
          </motion.span>
          <span className="truncate text-muted-foreground">{c}</span>
        </li>
      ))}
    </ul>
  );
}

function EstimateVisual({ tick, still }: VisualProps) {
  return (
    <div className="flex items-center gap-3">
      <span className="relative overflow-hidden rounded-full border px-4 py-2 font-mono text-lg font-semibold tracking-tight">
        $44.82
        {!still && (
          <motion.span
            key={tick}
            aria-hidden
            className="absolute inset-y-0 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-primary/35 to-transparent"
            initial={{ left: "-60%" }}
            animate={{ left: "130%" }}
            transition={{ duration: 1.1, ease: "easeInOut" }}
          />
        )}
      </span>
      <span className="text-xs leading-tight text-muted-foreground">SUV · fixed price<br />paid when you book</span>
    </div>
  );
}

const CLASSES = ["Economy", "Comfort", "Premium", "SUV", "Luxury", "Van"];

function ChoiceVisual({ tick, still }: VisualProps) {
  const sel = still ? 3 : tick % CLASSES.length;
  return (
    <div className="flex max-w-[300px] flex-wrap gap-1.5">
      {CLASSES.map((c, i) => (
        <span key={c} className={cn("relative rounded-full border px-2.5 py-1 text-xs transition-colors", i === sel ? "border-transparent text-primary-foreground" : "text-muted-foreground")}>
          {i === sel && (
            <motion.span layoutId="why-class" className="absolute inset-0 rounded-full bg-primary" transition={{ type: "spring", stiffness: 420, damping: 34 }} />
          )}
          <span className="relative">{c}</span>
        </span>
      ))}
    </div>
  );
}

const MODES = ["Ride now", "Schedule"];

function ToggleVisual({ tick, still }: VisualProps) {
  const sel = still ? 1 : tick % 2;
  return (
    <div className="flex items-center gap-3">
      <div className="flex gap-1 rounded-full border p-1">
        {MODES.map((m, i) => (
          <span key={m} className={cn("relative rounded-full px-3.5 py-1.5 text-xs", i === sel ? "text-primary-foreground" : "text-muted-foreground")}>
            {i === sel && (
              <motion.span layoutId="why-mode" className="absolute inset-0 rounded-full bg-primary" transition={{ type: "spring", stiffness: 420, damping: 34 }} />
            )}
            <span className="relative">{m}</span>
          </span>
        ))}
      </div>
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={sel}
          initial={{ opacity: 0, x: 6 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -6 }}
          transition={{ duration: 0.25 }}
          className="font-mono text-[11px] text-muted-foreground"
        >
          {sel ? "Fri · 6:30 PM" : "As soon as possible"}
        </motion.span>
      </AnimatePresence>
    </div>
  );
}

function SplitVisual({ tick, still }: VisualProps) {
  const k = still ? "s" : tick % 2;
  return (
    <div className="w-full max-w-[280px]">
      <div className="flex h-5 gap-0.5 overflow-hidden rounded-md">
        <motion.span
          key={`p${k}`}
          className="flex items-center overflow-hidden whitespace-nowrap rounded-sm bg-foreground pl-2 font-mono text-[10px] text-background"
          initial={{ width: still ? "80%" : "0%" }} animate={{ width: "80%" }}
          transition={{ duration: 0.9, ease: EASE }}
        >
          Provider 80%
        </motion.span>
        <span className="flex flex-1 items-center justify-center rounded-sm bg-muted font-mono text-[10px] text-muted-foreground">20%</span>
      </div>
      <div className="mt-1.5 flex items-center justify-between font-mono text-[10px] text-muted-foreground">
        <span>+ tip</span>
        <span className="text-foreground">100% to driver</span>
      </div>
    </div>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { AnimatePresence, motion, useInView, useReducedMotion, type PanInfo } from "motion/react";
import { BadgeCheck, Briefcase, CalendarDays, CarFront, Check, Clock, CreditCard, Loader2, Lock, Search, Star, Users } from "lucide-react";
import { cn } from "@/lib/utils";
import { HOW_IT_WORKS } from "@/lib/mock/content";
import { EASE, Reveal } from "@/components/landing/reveal";

const DURATIONS = [4200, 3800, 4000, 4200];

/** Runs `fn` after `ms` unless instant; resets when the screen remounts. */
function useAfter(ms: number, instant: boolean) {
  const [done, setDone] = useState(instant);
  useEffect(() => {
    if (instant) return;
    const t = setTimeout(() => setDone(true), ms);
    return () => clearTimeout(t);
  }, [ms, instant]);
  return done || instant;
}

function useTypewriter(text: string, startMs: number, instant: boolean, speed = 45) {
  const [n, setN] = useState(instant ? text.length : 0);
  useEffect(() => {
    if (instant) return;
    let i: ReturnType<typeof setInterval>;
    const t = setTimeout(() => {
      i = setInterval(() => setN((c) => (c >= text.length ? (clearInterval(i), c) : c + 1)), speed);
    }, startMs);
    return () => { clearTimeout(t); clearInterval(i); };
  }, [text, startMs, instant, speed]);
  return instant ? text : text.slice(0, n);
}

export function BookingWalkthrough() {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { margin: "-80px" });
  const reduce = !!useReducedMotion();
  const [step, setStep] = useState(0);

  // One timer per step; only while on screen. Reduced motion: manual only.
  useEffect(() => {
    if (!inView || reduce) return;
    const t = setTimeout(() => setStep((s) => (s + 1) % HOW_IT_WORKS.length), DURATIONS[step]);
    return () => clearTimeout(t);
  }, [step, inView, reduce]);

  const count = HOW_IT_WORKS.length;
  const go = (n: number) => setStep((n + count) % count);
  // Phones: swipe the demo left or right to move between steps.
  const onSwipe = (_: unknown, info: PanInfo) => {
    if (Math.abs(info.offset.x) < 50 || Math.abs(info.offset.x) < Math.abs(info.offset.y)) return;
    go(step + (info.offset.x < 0 ? 1 : -1));
  };

  return (
    <Reveal>
      <div ref={ref}>
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[320px_minmax(0,1fr)] lg:items-stretch lg:gap-12">
          {/* ── step rail ── */}
          <div className="lg:flex lg:flex-col lg:justify-center">
            <div className="flex items-center justify-between">
              <span className="eyebrow flex items-center gap-2 text-muted-foreground">
                <span className="relative flex size-2">
                  <span className="absolute inline-flex size-full animate-ping rounded-full bg-primary opacity-75 motion-reduce:animate-none" />
                  <span className="relative inline-flex size-2 rounded-full bg-primary" />
                </span>
                Booking a ride
              </span>
              <span className="font-mono text-[11px] text-muted-foreground">0{step + 1} / 0{count}</span>
            </div>

            {/* Phones: a story-style bar per step, right above the demo it drives. */}
            <div className="mt-4 flex gap-1.5 lg:hidden" role="group" aria-label="Booking steps">
              {HOW_IT_WORKS.map((s, i) => (
                <button key={s.title} type="button" onClick={() => go(i)} aria-label={`Step ${i + 1}: ${s.title}`} aria-current={i === step ? "step" : undefined} className="flex h-6 flex-1 items-center">
                  <span className="relative block h-1 w-full overflow-hidden rounded-full bg-border">
                    {i < step && <span className="absolute inset-0 bg-primary" />}
                    {i === step && (
                      <motion.span
                        key={`${step}-${inView}`}
                        className="absolute inset-y-0 left-0 bg-primary"
                        initial={{ width: reduce ? "100%" : "0%" }}
                        animate={{ width: reduce || inView ? "100%" : "0%" }}
                        transition={{ duration: reduce ? 0 : DURATIONS[i] / 1000, ease: "linear" }}
                      />
                    )}
                  </span>
                </button>
              ))}
            </div>

            <div className="mt-3 min-h-[4.5rem] lg:mt-4 lg:h-8 lg:min-h-0 lg:overflow-hidden" role="status" aria-live="polite">
              <AnimatePresence mode="wait" initial={false}>
                <motion.p
                  key={step}
                  initial={{ opacity: 0, y: 12, filter: "blur(4px)" }}
                  animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                  exit={{ opacity: 0, y: -12, filter: "blur(4px)" }}
                  transition={{ duration: 0.3 }}
                  className="lg:truncate"
                >
                  <span className="block text-xl font-semibold tracking-tight">{HOW_IT_WORKS[step].title}</span>
                  <span className="mt-1 block text-sm text-muted-foreground lg:hidden">{HOW_IT_WORKS[step].text}</span>
                </motion.p>
              </AnimatePresence>
            </div>

            <ol className="mt-7 hidden lg:block">
              {HOW_IT_WORKS.map((s, i) => {
                const done = i < step;
                const active = i === step;
                const Icon = s.icon;
                return (
                  <li key={s.title} className="relative pb-6 last:pb-0">
                    {i < HOW_IT_WORKS.length - 1 && (
                      <span aria-hidden className="absolute bottom-1 left-[15px] top-10 w-px overflow-hidden bg-border">
                        {done && <span className="block size-full bg-primary" />}
                        {active && !reduce && (
                          <motion.span
                            key={`${step}-${inView}`}
                            className="block w-full bg-primary"
                            initial={{ height: "0%" }}
                            animate={{ height: inView ? "100%" : "0%" }}
                            transition={{ duration: DURATIONS[i] / 1000, ease: "linear" }}
                          />
                        )}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => setStep(i)}
                      aria-current={active ? "step" : undefined}
                      className="group flex w-full gap-3.5 rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <span
                        className={cn(
                          "relative grid size-8 shrink-0 place-items-center rounded-full border transition-colors duration-300",
                          done && "border-primary bg-primary text-primary-foreground",
                          active && "border-primary bg-primary/15 text-foreground",
                          !done && !active && "text-muted-foreground group-hover:border-foreground/30",
                        )}
                      >
                        {done ? <Check className="size-4" strokeWidth={3} /> : <Icon className="size-4" />}
                      </span>
                      <span className="min-w-0 pt-1">
                        <span className={cn("block text-sm font-medium leading-tight", !done && !active && "text-muted-foreground group-hover:text-foreground")}>
                          {s.title}
                        </span>
                        <span className="mt-1 block text-xs leading-relaxed text-muted-foreground">{s.text}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </div>

          {/* ── browser window ── */}
          <div className="relative isolate lg:flex lg:flex-col">
            <div aria-hidden className="absolute inset-x-0 -inset-y-10 -z-10 rounded-[3rem] bg-[radial-gradient(closest-side,color-mix(in_oklch,var(--primary)_14%,transparent),transparent)] blur-2xl" />
            <div className="@container relative flex w-full flex-col overflow-hidden rounded-2xl border bg-background shadow-[0_20px_50px_-24px_rgba(0,0,0,0.25)] ring-1 ring-black/[0.02] md:shadow-[0_40px_90px_-30px_rgba(0,0,0,0.25)] lg:flex-1">
              {/* chrome */}
              <div className="flex items-center gap-3 border-b bg-muted/50 px-3 py-2 @md:px-4 @md:py-2.5">
                <div className="hidden gap-1.5 @md:flex">
                  <span className="size-2.5 rounded-full bg-[#ff5f57]/70" />
                  <span className="size-2.5 rounded-full bg-[#febc2e]/70" />
                  <span className="size-2.5 rounded-full bg-[#28c840]/70" />
                </div>
                <div className="mx-auto flex h-7 w-full max-w-[340px] items-center justify-center gap-1.5 overflow-hidden rounded-md border bg-background px-3">
                  <Lock className="size-3 shrink-0 text-brand-ink" />
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.span
                      key={step}
                      initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.25 }}
                      className="truncate font-mono text-[11px] text-muted-foreground"
                    >
                      rezerve.la<span className="text-foreground">{URLS[step]}</span>
                    </motion.span>
                  </AnimatePresence>
                </div>
                <span className="hidden w-[42px] @md:block" />
              </div>
              {/* site nav */}
              <div className="hidden items-center gap-6 border-b px-5 py-2.5 @md:flex">
                <span className="flex items-center gap-2">
                  <Image src="/brand/rezerve-mark.png" alt="" width={22} height={22} className="size-[22px] rounded-md" />
                  <span className="text-xs font-semibold uppercase tracking-[0.18em]">Rezerve</span>
                </span>
                <div className="hidden gap-5 text-[11px] text-muted-foreground @md:flex">
                  <span className="text-foreground">Ride</span><span>My trips</span><span>Safety</span><span>Help</span>
                </div>
                <span className="ml-auto grid size-7 place-items-center rounded-full bg-primary/20 text-[10px] font-semibold text-brand-ink">AM</span>
              </div>
              {/* page */}
              <motion.div
                className="h-[372px] touch-pan-y overflow-hidden p-4 @md:h-[400px] @md:p-5 @lg:h-auto @lg:min-h-[420px] @lg:flex-1 @lg:p-7"
                onPanEnd={onSwipe}
              >
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={step}
                    initial={{ opacity: 0, y: 16, filter: "blur(6px)" }}
                    animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                    exit={{ opacity: 0, y: -16, filter: "blur(6px)" }}
                    transition={{ duration: 0.35, ease: EASE }}
                    className="h-full"
                  >
                    {step === 0 && <WhereScreen instant={reduce} />}
                    {step === 1 && <PickScreen instant={reduce} />}
                    {step === 2 && <ConfirmScreen instant={reduce} />}
                    {step === 3 && <PayScreen instant={reduce} />}
                  </motion.div>
                </AnimatePresence>
              </motion.div>
            </div>
          </div>
        </div>
      </div>
    </Reveal>
  );
}

/* ───────────── screens (web layouts) ───────────── */

const URLS = ["/book", "/book/vehicles", "/rides/DO-20481", "/rides/DO-20481"];

function PageTitle({ children, sub }: { children: React.ReactNode; sub?: string }) {
  return (
    <div className="mb-3 @md:mb-5">
      <p className="text-lg font-semibold tracking-tight @lg:text-xl">{children}</p>
      {sub && <p className="mt-0.5 text-xs text-muted-foreground">{sub}</p>}
    </div>
  );
}

function WhereScreen({ instant }: { instant: boolean }) {
  const pickup = useTypewriter("LAX, 1 World Way", 300, instant);
  const drop = useTypewriter("Santa Monica Pier", 1400, instant);
  const when = useAfter(2300, instant);
  const ready = useAfter(2800, instant);
  return (
    <div className="flex h-full flex-col">
      <PageTitle sub="Book now or schedule ahead.">Where are you going?</PageTitle>
      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border bg-border @lg:flex @lg:h-[64px]">
        <Seg className="col-span-2 @lg:flex-[1.4]" label="Pickup" marker={<span className="size-2.5 rounded-full border-2 border-foreground" />}>
          <Typed value={pickup} placeholder="Pickup location" typing={!instant && pickup.length > 0 && drop.length === 0} />
        </Seg>
        <Seg className="col-span-2 @lg:flex-[1.4]" label="Drop-off" marker={<span className="size-2.5 bg-foreground" />}>
          <Typed value={drop} placeholder="Where to?" typing={!instant && drop.length > 0 && !when} />
        </Seg>
        <Seg className="@lg:flex-1" label="Date" marker={<CalendarDays className="size-3.5 text-muted-foreground" />}>
          <Fade show={when}>Today</Fade>
        </Seg>
        <Seg className="@lg:flex-1" label="Time" marker={<Clock className="size-3.5 text-muted-foreground" />}>
          <Fade show={when} delay={0.08}>6:30 PM</Fade>
        </Seg>
        <div className="col-span-2 grid place-items-center bg-background p-1.5 @lg:col-span-1">
          <motion.span
            animate={ready ? { opacity: 1, scale: [1, 1.05, 1] } : { opacity: 0.45, scale: 1 }}
            transition={{ duration: 0.6, ease: EASE }}
            className="inline-flex h-full min-h-10 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-medium text-primary-foreground"
          >
            <Search className="size-4" /> Search
          </motion.span>
        </div>
      </div>
      <RouteMap className="mt-4 hidden min-h-0 flex-1 @lg:block" drawn={drop.length > 0} chip={ready ? "27 km · about 38 min" : undefined} />
      <p className="mt-3 text-center text-[11px] text-muted-foreground">Pay when you book. Full refund before a driver accepts.</p>
    </div>
  );
}

/**
 * A stylised map: soft street grid, a dashed route from pickup (ring) to
 * drop-off (square), and an optional car riding along it (0–1).
 */
function RouteMap({ className, drawn = true, chip, car, instant = false }: { className?: string; drawn?: boolean; chip?: string; car?: number; instant?: boolean }) {
  const path = "M 60 150 C 160 150, 170 60, 280 70 S 420 130, 540 50";
  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-2xl border bg-muted/40",
        // street grid, independent of the route's scale
        "bg-[linear-gradient(color-mix(in_oklch,var(--foreground)_6%,transparent)_1px,transparent_1px),linear-gradient(90deg,color-mix(in_oklch,var(--foreground)_6%,transparent)_1px,transparent_1px)] [background-size:36px_36px]",
        className,
      )}
    >
      {/* The route always fits (meet); roads and coast run past the viewBox to fill any shape. */}
      <svg aria-hidden viewBox="20 20 560 160" preserveAspectRatio="xMidYMid meet" overflow="visible" className="absolute inset-0 size-full p-3">
        <path d="M -2000 112 L 2600 92" stroke="currentColor" strokeOpacity="0.07" strokeWidth="12" className="text-foreground" />
        <path d="M 190 -400 L 250 600" stroke="currentColor" strokeOpacity="0.07" strokeWidth="9" className="text-foreground" />
        <path d="M 440 -400 L 395 600" stroke="currentColor" strokeOpacity="0.05" strokeWidth="7" className="text-foreground" />
        <path d="M 520 600 C 560 200, 640 150, 2600 110 L 2600 600 Z" className="fill-sky-500/10" />
        <motion.path
          d={path} fill="none" stroke="var(--primary)" strokeWidth="4" strokeLinecap="round"
          initial={false} animate={{ pathLength: drawn ? 1 : 0, opacity: drawn ? 1 : 0 }}
          transition={{ duration: 1.1, ease: EASE }}
        />
        <path d={path} fill="none" stroke="currentColor" strokeOpacity="0.35" strokeWidth="1.5" strokeDasharray="2 8" strokeLinecap="round" className="text-foreground" />
        <circle cx="60" cy="150" r="9" className="fill-background stroke-foreground" strokeWidth="4" />
        <rect x="531" y="41" width="18" height="18" rx="4" className="fill-foreground" />
        {car !== undefined && <CarOnRoute path={path} to={car} instant={instant} />}
      </svg>
      <AnimatePresence>
        {chip && (
          <motion.span
            initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
            transition={{ duration: 0.3, ease: EASE }}
            className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-full border bg-background/90 px-3 py-1 font-mono text-[11px] shadow-sm backdrop-blur"
          >
            <span className="size-1.5 rounded-full bg-primary" />{chip}
          </motion.span>
        )}
      </AnimatePresence>
    </div>
  );
}

function Seg({ label, marker, className, children }: { label: string; marker: React.ReactNode; className?: string; children: React.ReactNode }) {
  return (
    <div className={cn("flex min-w-0 items-center gap-3 bg-background px-4 py-2.5", className)}>
      <span className="grid size-4 shrink-0 place-items-center">{marker}</span>
      <div className="min-w-0">
        <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">{label}</p>
        <div className="h-5 truncate text-sm">{children}</div>
      </div>
    </div>
  );
}

function Typed({ value, placeholder, typing }: { value: string; placeholder: string; typing: boolean }) {
  return (
    <>
      {value || <span className="text-muted-foreground">{placeholder}</span>}
      {typing && <span className="ml-px inline-block h-4 w-px translate-y-0.5 animate-pulse bg-foreground" />}
    </>
  );
}

function Fade({ show, delay = 0, children }: { show: boolean; delay?: number; children: React.ReactNode }) {
  return (
    <motion.span initial={false} animate={{ opacity: show ? 1 : 0, y: show ? 0 : 4 }} transition={{ duration: 0.3, delay, ease: EASE }} className="inline-block">
      {children}
    </motion.span>
  );
}

const RIDES = [
  { name: "Economy", seats: 4, bags: 2, eta: "4 min", price: "$28–32", image: "/vehicles/economy.jpg" },
  { name: "Comfort", seats: 4, bags: 3, eta: "6 min", price: "$33–37", image: "/vehicles/comfort.jpg" },
  { name: "SUV", seats: 6, bags: 5, eta: "5 min", price: "$44–49", image: "/vehicles/suv.jpg" },
];

function PickScreen({ instant }: { instant: boolean }) {
  const picked = useAfter(1500, instant);
  const sel = picked ? 2 : 0;
  return (
    <div className="flex h-full flex-col">
      <PageTitle sub="LAX → Santa Monica Pier · Today 6:30 PM">Choose a vehicle</PageTitle>
      <div className="grid gap-2 @lg:grid-cols-3 @lg:gap-4">
        {RIDES.map((r, i) => (
          <motion.div
            key={r.name}
            initial={instant ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: i * 0.1, ease: EASE }}
            className="relative flex items-center gap-3 rounded-xl border p-2.5 @lg:flex-col @lg:items-stretch @lg:gap-0 @lg:overflow-hidden @lg:p-0"
          >
            {sel === i && (
              <motion.span layoutId="ride-pick-web" className="absolute inset-0 z-10 rounded-xl border-2 border-primary bg-primary/[0.06]" transition={{ type: "spring", stiffness: 380, damping: 32 }} />
            )}
            <span className="relative h-10 w-14 shrink-0 overflow-hidden rounded-lg bg-muted @lg:h-auto @lg:w-full @lg:rounded-none @lg:aspect-[16/8]">
              <Image src={r.image} alt="" fill sizes="(min-width: 1024px) 240px, 56px" className="object-cover" />
              {sel === i && (
                <span className="absolute right-2 top-2 z-20 hidden items-center gap-1 rounded-full bg-primary px-2 py-0.5 text-[10px] font-semibold text-primary-foreground @lg:inline-flex">
                  <Check className="size-3" strokeWidth={3} /> Selected
                </span>
              )}
            </span>
            <div className="relative min-w-0 flex-1 @lg:flex @lg:items-end @lg:justify-between @lg:gap-2 @lg:p-3.5">
              <div className="min-w-0">
                <p className="text-sm font-medium">{r.name}</p>
                <p className="mt-0.5 flex items-center gap-2.5 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1"><Users className="size-3" />{r.seats}</span>
                  <span className="inline-flex items-center gap-1"><Briefcase className="size-3" />{r.bags}</span>
                  <span className="inline-flex items-center gap-1"><Clock className="size-3" />{r.eta}</span>
                </p>
              </div>
              <span className="hidden font-mono text-base font-semibold @lg:block">{r.price}</span>
            </div>
            <span className="relative font-mono text-sm @lg:hidden">{r.price}</span>
          </motion.div>
        ))}
      </div>
      <div className="mt-auto flex items-center justify-between gap-3 border-t pt-4">
        <p className="text-xs text-muted-foreground">
          <span className="font-medium text-foreground">{picked ? "SUV" : "Economy"}</span> · upfront price, paid when you book
        </p>
        <motion.span animate={{ opacity: picked ? 1 : 0.45 }} className="inline-flex h-9 shrink-0 items-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground">
          Continue
        </motion.span>
      </div>
    </div>
  );
}

function ConfirmScreen({ instant }: { instant: boolean }) {
  const found = useAfter(1300, instant);
  return (
    <div className="flex h-full flex-col">
      <PageTitle sub="Booking DO-20481">{found ? "You're booked" : "Finding your driver…"}</PageTitle>
      <div className="grid gap-3 @lg:grid-cols-[1.2fr_1fr]">
        <div className="rounded-2xl border p-4">
          <AnimatePresence mode="wait" initial={false}>
            {!found ? (
              <motion.div key="search" exit={{ opacity: 0 }} className="flex items-center gap-3">
                <Loader2 className="size-5 animate-spin text-muted-foreground" />
                <div className="flex-1 space-y-2">
                  <div className="h-2.5 w-2/3 animate-pulse rounded bg-muted" />
                  <div className="h-2 w-1/2 animate-pulse rounded bg-muted" />
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="found"
                initial={instant ? false : { opacity: 0, y: 10, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ type: "spring", stiffness: 300, damping: 26 }}
                className="flex items-center gap-3"
              >
                <span className="block shrink-0 rounded-full bg-primary p-[2px]">
                  <span className="block rounded-full bg-background p-[2px]">
                    <Image src="/drivers/jordan.jpg" alt="" width={48} height={48} className="block size-11 rounded-full object-cover @lg:size-12" />
                  </span>
                </span>
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1.5 font-medium">
                    Jordan R. <BadgeCheck className="size-4 text-brand-ink" aria-label="Verified" />
                    <span className="inline-flex items-center gap-0.5 text-xs font-normal text-muted-foreground"><Star className="size-3 fill-amber-400 text-amber-400" />4.9</span>
                  </p>
                  <p className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">
                    Black Chevrolet Tahoe
                    <span className="rounded border bg-muted px-1.5 py-px font-mono text-[10px] font-semibold tracking-wider text-foreground">8KZM214</span>
                  </p>
                </div>
                <span className="hidden text-right @lg:block">
                  <span className="block font-mono text-sm font-semibold">6 min</span>
                  <span className="block text-[11px] text-muted-foreground">to pickup</span>
                </span>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <Info k="Pickup" v="LAX" />
          <Info k="Drop-off" v="Santa Monica Pier" />
          <Info k="Time" v="Today, 6:30 PM" />
          <Info k="Plate" v={found ? "8KZM214" : "—"} mono />
        </div>
      </div>
      <RouteMap className="mt-3 hidden min-h-0 flex-1 @lg:block" chip={found ? "Jordan is 6 min from LAX" : "Searching nearby drivers…"} />
      <motion.span
        initial={false}
        animate={found ? { opacity: 1, y: 0 } : { opacity: 0, y: 8 }}
        transition={{ duration: 0.35, delay: instant ? 0 : 0.3, ease: EASE }}
        className="mt-auto inline-flex items-center justify-center gap-2 rounded-xl bg-primary/15 py-3 text-sm font-medium text-brand-ink @lg:mt-3"
      >
        <Check className="size-4" strokeWidth={3} /> Confirmed · updates on your ride page
      </motion.span>
    </div>
  );
}

function Info({ k, v, mono }: { k: string; v: string; mono?: boolean }) {
  return (
    <div className="rounded-lg bg-muted/60 px-3 py-2">
      <p className="text-muted-foreground">{k}</p>
      <p className={cn("mt-0.5 truncate font-medium", mono && "font-mono")}>{v}</p>
    </div>
  );
}

function PayScreen({ instant }: { instant: boolean }) {
  const arrived = useAfter(2200, instant);
  return (
    <div className="flex h-full flex-col">
      <PageTitle sub="Booking DO-20481 · SUV">{arrived ? "Trip complete" : "On your way"}</PageTitle>
      <div className="grid gap-3 @lg:min-h-0 @lg:flex-1 @lg:grid-cols-[1.3fr_1fr]">
        <div className="flex flex-col rounded-2xl border p-4">
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>LAX</span><span>Santa Monica Pier</span>
          </div>
          <TripMap instant={instant} />
          <p className="mt-3 text-xs text-muted-foreground">{arrived ? "Dropped off at 6:52 PM" : "Arriving around 6:52 PM"}</p>
        </div>
        <motion.div
          initial={false}
          animate={arrived ? { opacity: 1, x: 0 } : { opacity: 0.35, x: 0 }}
          transition={{ duration: 0.4, ease: EASE }}
          className="space-y-2 rounded-2xl border p-4 text-sm"
        >
          <p className="eyebrow mb-1 text-muted-foreground">Receipt</p>
          <div className="flex justify-between"><span className="text-muted-foreground">Paid when booking</span><span className="font-mono">$40.00</span></div>
          <div className="flex justify-between"><span className="text-muted-foreground">Tip for Jordan</span><span className="font-mono">{arrived ? "$6.00" : "—"}</span></div>
          <div className="flex justify-between border-t pt-2 font-medium"><span>Total</span><span className="font-mono">{arrived ? "$46.00" : "$40.00"}</span></div>
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground"><CreditCard className="size-3.5" />Visa •• 4242</p>
          <p className="text-xs text-muted-foreground">{arrived ? "Tips are optional and go 100% to your driver" : "Nothing more to pay for the ride"}</p>
        </motion.div>
      </div>
      <p className="mt-auto pt-3 text-center text-[11px] text-muted-foreground @lg:mt-0">Paid by card through Rezerve. Your receipt is on the ride page.</p>
    </div>
  );
}

/** Step 4's map: the car drives from pickup to drop-off once. */
function TripMap({ instant }: { instant: boolean }) {
  const [at, setAt] = useState(instant ? 1 : 0);
  useEffect(() => {
    if (instant) return;
    const t = setTimeout(() => setAt(1), 60);
    return () => clearTimeout(t);
  }, [instant]);
  return <RouteMap className="mt-3 h-24 @lg:h-auto @lg:min-h-28 @lg:flex-1" car={at} instant={instant} />;
}

/** A car marker that drives along `path` (inside the map's SVG) to fraction `to`. */
function CarOnRoute({ path, to, instant }: { path: string; to: number; instant: boolean }) {
  const ref = useRef<SVGPathElement>(null);
  const [pt, setPt] = useState({ x: 60, y: 150 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const total = el.getTotalLength();
    if (instant) {
      const p = el.getPointAtLength(total * to);
      // Reduced motion: jump straight to the end, no animation frames.
      const raf = requestAnimationFrame(() => setPt({ x: p.x, y: p.y }));
      return () => cancelAnimationFrame(raf);
    }
    const start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / 2000);
      const eased = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
      const p = el.getPointAtLength(total * to * eased);
      setPt({ x: p.x, y: p.y });
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [to, instant]);
  return (
    <>
      <path ref={ref} d={path} fill="none" stroke="none" />
      <g transform={`translate(${pt.x} ${pt.y})`}>
        <circle r="15" className="fill-foreground stroke-background" strokeWidth="4" />
        <g transform="translate(-7 -7)" className="text-background">
          <CarFront width={14} height={14} />
        </g>
      </g>
    </>
  );
}

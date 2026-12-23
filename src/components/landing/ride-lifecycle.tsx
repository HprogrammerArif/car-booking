"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { AnimatePresence, motion, useInView, useReducedMotion } from "motion/react";
import { Check, CreditCard, Star } from "lucide-react";
import { cn } from "@/lib/utils";
import { EASE, MaskLines } from "./reveal";

type Step = { status: string; title: string; text: string };

/** How long each step stays on screen while the walkthrough plays by itself. */
const STEP_MS = 3800;

export function RideLifecycle({ steps }: { steps: readonly Step[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { amount: 0.4 });
  const reduceMotion = useReducedMotion();
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const playing = inView && !paused && !reduceMotion;

  // Plays through the steps on its own while the section is on screen.
  // Hovering or focusing the list pauses it; picking a step jumps there.
  useEffect(() => {
    if (!playing) return;
    const t = setTimeout(() => setActive((a) => (a + 1) % steps.length), STEP_MS);
    return () => clearTimeout(t);
  }, [playing, active, steps.length]);

  return (
    <section className="py-12 md:py-24 lg:py-28">
      <div className="mx-auto max-w-site px-4">
        <div className="mb-8 grid gap-6 md:mb-12 lg:grid-cols-2 lg:items-end lg:gap-16">
          <div>
            <p className="eyebrow mb-4 md:mb-5">01 — For riders</p>
            <h2 className="display text-[2.5rem] md:text-6xl">
              <MaskLines lines={["From request", "to receipt."]} />
            </h2>
          </div>
          <p className="max-w-lg text-muted-foreground">
            You always know who&apos;s coming, in what car, and what you&apos;ll pay. The price is fixed when you book.
          </p>
        </div>

        <div ref={ref} className="grid gap-12 lg:grid-cols-2 lg:items-start lg:gap-16">
          <div className="hidden lg:block">
            <PhoneMock steps={steps} active={active} />
          </div>

          <ol
            className="relative"
            onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}
            onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}
          >
            <span aria-hidden className="absolute left-[11px] top-3 h-[calc(100%-1.5rem)] w-px bg-border lg:left-[27px] lg:top-7 lg:h-[calc(100%-3.5rem)]" />
            {steps.map((s, i) => {
              const on = i === active;
              return (
                <li key={s.status} className="relative pb-5 last:pb-0 lg:pb-1">
                  <button
                    type="button"
                    onClick={() => setActive(i)}
                    aria-current={on ? "step" : undefined}
                    className={cn(
                      "flex w-full gap-4 rounded-2xl text-left transition-colors duration-300 md:gap-6 lg:px-4 lg:py-4",
                      "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                      on ? "lg:bg-muted/70" : "lg:hover:bg-muted/40",
                    )}
                  >
                    <span
                      className={cn(
                        "relative z-10 mt-0.5 grid size-6 shrink-0 place-items-center rounded-full border bg-background font-mono text-[10px] transition-colors duration-500 md:mt-1",
                        // Phones show every step at once; the highlight is for desktop.
                        i <= active && "lg:border-primary lg:bg-primary lg:text-primary-foreground",
                      )}
                    >
                      {i < active ? <><Check className="hidden size-3 lg:block" /><span className="lg:hidden">{i + 1}</span></> : i + 1}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-mono text-[11px] text-muted-foreground md:text-xs">{s.status}</span>
                      <span className={cn("mt-1 block text-lg font-semibold tracking-tight transition-colors md:text-2xl", !on && "lg:text-muted-foreground")}>
                        {s.title}
                      </span>
                      {/* On desktop only the current step opens; phones show every step's text. */}
                      <span className={cn("grid transition-[grid-template-rows] duration-500 ease-out", on ? "grid-rows-[1fr]" : "grid-rows-[1fr] lg:grid-rows-[0fr]")}>
                        <span className="overflow-hidden">
                          <span className="mt-1 block max-w-xl text-sm text-muted-foreground md:mt-2 md:text-base">{s.text}</span>
                        </span>
                      </span>
                      {on && playing && (
                        <span aria-hidden className="mt-4 hidden h-0.5 overflow-hidden rounded-full bg-border lg:block">
                          <motion.span
                            key={active}
                            className="block h-full origin-left rounded-full bg-primary"
                            initial={{ scaleX: 0 }} animate={{ scaleX: 1 }}
                            transition={{ duration: STEP_MS / 1000, ease: "linear" }}
                          />
                        </span>
                      )}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </section>
  );
}

/** One line of live detail under the status, per lifecycle step (by index). */
const STEP_DETAIL = [
  "Sending your trip to SUV drivers…",
  "Jordan accepted your ride",
  "Jordan is driving to LAX",
  "Look for a black Tahoe, plate 8KZM214",
  "Dropped off at 9:42 PM",
];

function PhoneMock({ steps, active }: { steps: readonly Step[]; active: number }) {
  const last = active === steps.length - 1;
  const step = steps[active];
  return (
    <div className="relative">
      {/* soft brand glow behind the card */}
      <div aria-hidden className="absolute -inset-6 -z-10 rounded-[3rem] bg-primary/15 blur-3xl" />

      <div className="dark rounded-[2.25rem] border bg-background p-3 text-foreground shadow-2xl shadow-black/25">
        <div className="overflow-hidden rounded-[1.75rem] border bg-card ring-1 ring-inset ring-white/5">
          {/* header */}
          <div className="flex items-center justify-between px-6 pt-6">
            <span className="eyebrow">Ride RZV-K7M4QX</span>
            <span
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[11px] transition-colors duration-500",
                last ? "border-primary/40 bg-primary/10 text-primary" : "border-white/10 bg-white/5 text-muted-foreground",
              )}
            >
              {last ? (
                <Check className="size-3" />
              ) : (
                <span className="relative flex size-1.5">
                  <span className="absolute inset-0 animate-ping rounded-full bg-primary opacity-75" />
                  <span className="relative size-1.5 rounded-full bg-primary" />
                </span>
              )}
              {last ? "Complete" : "Live"}
            </span>
          </div>

          {/* segmented progress */}
          <div className="mx-6 mt-5 flex gap-1.5">
            {steps.map((s, i) => (
              <div key={s.status} className="relative h-1 flex-1 overflow-hidden rounded-full bg-white/10">
                <motion.div
                  className="absolute inset-y-0 left-0 rounded-full bg-primary"
                  initial={false}
                  animate={{ width: i <= active ? "100%" : "0%" }}
                  transition={{ duration: 0.5, ease: EASE, delay: i === active ? 0.1 : 0 }}
                />
              </div>
            ))}
          </div>

          {/* status */}
          <div className="h-[6.5rem] px-6 pt-5">
            <AnimatePresence mode="wait">
              <motion.div
                key={step.status}
                initial={{ opacity: 0, y: 14, filter: "blur(4px)" }}
                animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                exit={{ opacity: 0, y: -14, filter: "blur(4px)" }}
                transition={{ duration: 0.35 }}
              >
                <p className="text-xs text-muted-foreground">Step {active + 1} of {steps.length}</p>
                <p className="mt-1 text-[1.75rem] leading-tight font-semibold tracking-tight">{step.status}</p>
                <p className="mt-1 text-sm text-primary/90">{STEP_DETAIL[active] ?? ""}</p>
              </motion.div>
            </AnimatePresence>
          </div>

          {/* route */}
          <div className="mx-6 mt-2 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
            <div className="relative grid gap-4 pl-7 text-sm">
              <span aria-hidden className="absolute left-[5px] top-[7px] size-2.5 rounded-full border-2 border-foreground" />
              <span aria-hidden className="absolute left-[9.5px] top-[19px] h-[calc(100%-32px)] border-l border-dashed border-foreground/30" />
              <span aria-hidden className="absolute bottom-[7px] left-[5px] size-2.5 rounded-[3px] bg-foreground" />
              <div className="flex items-baseline justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-[11px] text-muted-foreground">Pickup</p>
                  <p className="truncate font-medium">LAX, 1 World Way</p>
                </div>
                <span className="shrink-0 font-mono text-xs text-muted-foreground tabular-nums">9:04 PM</span>
              </div>
              <div className="flex items-baseline justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-[11px] text-muted-foreground">Drop-off</p>
                  <p className="truncate font-medium">Santa Monica Pier</p>
                </div>
                <span className="shrink-0 font-mono text-xs text-muted-foreground tabular-nums">{last ? "9:42 PM" : "~9:40 PM"}</span>
              </div>
            </div>
          </div>

          {/* driver */}
          <AnimatePresence initial={false}>
            {active >= 1 && (
              <motion.div
                key="driver"
                initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.45, ease: EASE }}
                className="overflow-hidden"
              >
                <div className="flex items-center gap-4 px-6 pt-5 pb-1">
                  <div className="relative shrink-0">
                    <span className="block rounded-full bg-primary p-[2px]">
                      <span className="block rounded-full bg-card p-[2px]">
                        <Image src="/drivers/jordan.jpg" alt="Jordan R., your driver" width={56} height={56} className="block size-14 rounded-full object-cover" />
                      </span>
                    </span>
                    <span className="absolute -right-0.5 -bottom-0.5 grid size-5 place-items-center rounded-full border-2 border-card bg-primary text-primary-foreground">
                      <Check className="size-3" strokeWidth={3} />
                    </span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-2 font-semibold">
                      Jordan R.
                      <span className="inline-flex items-center gap-0.5 text-xs font-medium text-muted-foreground">
                        <Star className="size-3 fill-amber-400 text-amber-400" />4.9
                      </span>
                    </p>
                    <div className="mt-1.5 flex items-center gap-2">
                      <span className="relative h-6 w-9 shrink-0 overflow-hidden rounded-md">
                        <Image src="/vehicles/suv.jpg" alt="" fill sizes="36px" className="object-cover" />
                      </span>
                      <span className="truncate text-xs text-muted-foreground">Black Chevrolet Tahoe</span>
                      <span className="shrink-0 rounded border border-white/20 bg-white/90 px-1.5 py-px font-mono text-[10px] font-semibold tracking-wider text-neutral-900">8KZM214</span>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* fare */}
          <div className="mt-5 flex items-center justify-between border-t bg-white/[0.03] px-6 py-5">
            <div>
              <p className="text-sm text-muted-foreground">{last ? "Total paid" : "Paid upfront"}</p>
              <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground/80">
                {last ? <><Check className="size-3 text-primary" />Receipt on your ride page</> : <><CreditCard className="size-3" />Visa •• 1881 · fixed price</>}
              </p>
            </div>
            <span className="font-mono text-2xl font-semibold tabular-nums">$38.40</span>
          </div>
        </div>
      </div>
    </div>
  );
}

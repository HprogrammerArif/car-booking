"use client";

import { AnimatePresence, motion } from "motion/react";
import { Check, CarFront, Flag, MapPin, Route, Search, UserCheck, type LucideIcon } from "lucide-react";
import { EASE } from "@/components/landing/reveal";
import { cn } from "@/lib/utils";
import { LiveBadge } from "./live-ride";

export type TrackerStep = {
  key: "SEARCHING" | "DRIVER_ASSIGNED" | "DRIVER_EN_ROUTE" | "DRIVER_ARRIVED" | "IN_PROGRESS" | "COMPLETED";
  label: string;
  /** When the ride reached this step, already formatted for the viewer ("4:15 PM"). */
  at?: string;
};

const STAGE: Record<TrackerStep["key"], { icon: LucideIcon; title: string; text: (driver?: string, plate?: string) => string }> = {
  SEARCHING: {
    icon: Search,
    title: "Finding your driver",
    text: () => "We're offering your ride to verified drivers nearby. When one accepts, their name, car and plate show up here. Cancelling is free until then.",
  },
  DRIVER_ASSIGNED: {
    icon: UserCheck,
    title: "Your driver is confirmed",
    text: (d) => `${d ?? "Your driver"} accepted your ride and will head out in time for your pickup.`,
  },
  DRIVER_EN_ROUTE: {
    icon: CarFront,
    title: "Your driver is on the way",
    text: (d) => `${d ?? "Your driver"} is heading to your pickup point now.`,
  },
  DRIVER_ARRIVED: {
    icon: MapPin,
    title: "Your driver has arrived",
    text: (d, plate) => `Meet ${d ?? "your driver"} at the pickup.${plate ? ` Check the plate (${plate}) before you get in.` : " Check the plate before you get in."}`,
  },
  IN_PROGRESS: {
    icon: Route,
    title: "You're on your way",
    text: () => "Sit back and enjoy the ride. Your receipt will be here when you arrive.",
  },
  COMPLETED: {
    icon: Flag,
    title: "You've arrived",
    text: () => "Thanks for riding with Rezerve. Your receipt is ready on this page.",
  },
};

/**
 * The rider's view of where their ride is: a highlighted card for the current
 * stage, then every step with the time it happened. Re-renders live as the
 * page refreshes from the socket.
 */
export function RideTracker({ steps, current, done, driverName, plate, waiting }: {
  steps: TrackerStep[];
  /** Index of the step the ride is on. */
  current: number;
  /** The ride is over: every step is ticked. */
  done?: boolean;
  driverName?: string;
  plate?: string;
  /** Still no driver close to pickup: say so plainly, and what happens next. */
  waiting?: { title: string; text: string };
}) {
  const active = steps[Math.min(current, steps.length - 1)];
  const stage = active.key === "SEARCHING" && waiting ? { ...STAGE.SEARCHING, title: waiting.title, text: () => waiting.text } : STAGE[active.key];
  const Icon = stage.icon;
  const firstName = driverName?.split(" ")[0];
  const progress = done ? 1 : current / (steps.length - 1);

  return (
    <section aria-labelledby="ride-status" className="overflow-hidden rounded-2xl border bg-card">
      <div className="flex items-center justify-between gap-3 px-5 pt-5 md:px-6 md:pt-6">
        <h2 id="ride-status" className="text-lg font-semibold">Ride status</h2>
        <LiveBadge />
      </div>

      {/* The stage the ride is at now. */}
      <div className="px-5 pt-4 md:px-6">
        <div className="relative overflow-hidden rounded-xl border border-primary/30 bg-primary/[0.06] p-4 md:p-5">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={active.key}
              initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.35, ease: EASE }}
              className="flex items-start gap-4"
            >
              <span className="relative grid size-12 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground shadow-sm">
                <Icon className="size-6" />
                {!done && <span aria-hidden className="absolute inset-0 animate-ping rounded-xl bg-primary/40 [animation-duration:2.2s] motion-reduce:hidden" />}
              </span>
              <div className="min-w-0">
                <p className="text-xs font-medium uppercase tracking-wider text-brand-ink">
                  {done ? "Ride complete" : `Step ${current + 1} of ${steps.length}`}
                </p>
                <p className="mt-0.5 text-lg font-semibold leading-snug">{stage.title}</p>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{stage.text(firstName, plate)}</p>
              </div>
            </motion.div>
          </AnimatePresence>
          {active.key === "SEARCHING" && !done && (
            <div aria-hidden className="absolute inset-x-0 bottom-0 h-1 overflow-hidden bg-primary/15">
              <div className="h-full w-1/3 animate-ride-search rounded-full bg-primary motion-reduce:animate-none" />
            </div>
          )}
        </div>
        {/* Overall progress across the six steps. */}
        <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-muted" role="progressbar" aria-label="Ride progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}>
          <div className="h-full rounded-full bg-primary transition-[width] duration-700 ease-out" style={{ width: `${Math.max(4, progress * 100)}%` }} />
        </div>
      </div>

      {/* Every step, with when it happened. */}
      <ol className="px-5 py-5 md:px-6">
        {steps.map((s, i) => {
          const complete = done || i < current;
          const now = !done && i === current;
          const last = i === steps.length - 1;
          return (
            <li key={s.key} aria-current={now ? "step" : undefined} className="relative flex gap-4 pb-5 last:pb-0">
              {!last && (
                <span aria-hidden className="absolute left-[13px] top-7 h-[calc(100%-1.75rem+0.25rem)] w-0.5 overflow-hidden rounded-full bg-border">
                  <span className={cn("block w-full origin-top bg-primary transition-transform duration-700 ease-out", complete ? "h-full scale-y-100" : "h-full scale-y-0")} />
                </span>
              )}
              <span
                className={cn(
                  "relative z-10 grid size-7 shrink-0 place-items-center rounded-full border-2 text-xs font-semibold transition-colors duration-500",
                  complete && "border-primary bg-primary text-primary-foreground",
                  now && "border-primary bg-background text-brand-ink ring-4 ring-primary/20",
                  !complete && !now && "border-border bg-background text-muted-foreground",
                )}
              >
                {complete ? <Check className="size-3.5" strokeWidth={3} /> : now ? <span className="size-2 animate-pulse rounded-full bg-primary motion-reduce:animate-none" /> : i + 1}
              </span>
              <div className="flex min-w-0 flex-1 items-baseline justify-between gap-3 pt-0.5">
                <span className={cn("text-sm", complete && "font-medium", now && "font-semibold", !complete && !now && "text-muted-foreground")}>
                  {s.label}
                  {now && <span className="ml-2 inline-block rounded-full bg-primary/15 px-2 py-0.5 align-middle text-[11px] font-medium text-brand-ink">Now</span>}
                </span>
                <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{s.at ?? (complete || now ? "" : "—")}</span>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

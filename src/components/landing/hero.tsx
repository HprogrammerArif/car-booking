"use client";

import { motion } from "motion/react";
import { Check } from "lucide-react";
import { QuickBookForm } from "@/components/booking/quick-book-form";
import type { HourlyOptions } from "@/lib/booking-options";
import { EASE, MaskLines } from "./reveal";

/** The three things a rider wants to know before they book. */
const PROMISES = ["Exact price before you pay", "Verified drivers, insured cars", "Free cancellation until a driver accepts"];

/**
 * The first screen: what Rezerve is, in one line, and the booking form. Nothing
 * else competes with the form, so a rider can start booking straight away.
 */
export function Hero({ hourly }: { hourly?: HourlyOptions | null }) {
  return (
    <section className="dark relative isolate overflow-hidden border-b bg-background text-foreground">
      <div aria-hidden className="absolute inset-0 -z-10">
        <div className="absolute inset-0 bg-[radial-gradient(60%_45%_at_50%_0%,color-mix(in_oklch,var(--foreground)_9%,transparent),transparent_70%)]" />
        <div className="grain absolute inset-0 opacity-[0.06]" />
      </div>

      <div className="mx-auto max-w-site px-4 pb-12 pt-8 text-center sm:pt-14 lg:pb-20 lg:pt-20">
        <h1 className="display mx-auto max-w-3xl text-[clamp(2.25rem,5.2vw,4.5rem)]">
          <MaskLines lines={["Airport rides,", "booked in a minute."]} />
        </h1>

        <motion.p
          className="mx-auto mt-4 max-w-xl text-base leading-relaxed text-muted-foreground sm:mt-5 sm:text-lg"
          initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.45, ease: EASE }}
        >
          Pickups at every Southern California airport, or any address in the US, with a driver we&apos;ve checked.
        </motion.p>

        <motion.div
          className="mx-auto mt-6 max-w-5xl sm:mt-9"
          initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, delay: 0.6, ease: EASE }}
        >
          <QuickBookForm layout="bar" submitLabel="See prices" hourly={hourly} quiet />
        </motion.div>

        <motion.ul
          aria-label="What you get"
          className="mx-auto mt-2 flex max-w-3xl flex-col items-center gap-x-8 gap-y-2 text-sm text-muted-foreground sm:flex-row sm:flex-wrap sm:justify-center"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.8, delay: 0.85 }}
        >
          {PROMISES.map((p) => (
            <li key={p} className="flex items-center gap-2">
              <Check aria-hidden className="size-4 shrink-0 text-primary" strokeWidth={2.5} />
              {p}
            </li>
          ))}
        </motion.ul>
      </div>
    </section>
  );
}

"use client";

import Image from "next/image";
import { motion } from "motion/react";
import { BadgeCheck, CarFront, Check, CreditCard, ShieldCheck } from "lucide-react";
import { EASE, MaskLines } from "@/components/landing/reveal";

const PROOF = [
  { icon: BadgeCheck, text: "Every driver reviewed" },
  { icon: CarFront, text: "Insured, inspected vehicles" },
  { icon: CreditCard, text: "Card payments, no cash" },
];

const DOCS = [
  { label: "Driver's license", detail: "Front and back" },
  { label: "Selfie match", detail: "Matches the license photo" },
  { label: "Driving record", detail: "Reviewed" },
  { label: "Background check", detail: "Reviewed" },
  { label: "Proof of insurance", detail: "Tracked for expiry" },
];

export function SafetyHero() {
  return (
    <section className="dark relative isolate overflow-hidden bg-background text-foreground">
      <div aria-hidden className="absolute -top-40 right-0 -z-10 size-[42rem] rounded-full bg-primary/10 blur-[140px]" />
      <div aria-hidden className="absolute inset-0 -z-10 bg-[linear-gradient(color-mix(in_oklch,var(--foreground)_5%,transparent)_1px,transparent_1px),linear-gradient(90deg,color-mix(in_oklch,var(--foreground)_5%,transparent)_1px,transparent_1px)] [background-size:56px_56px] [mask-image:radial-gradient(ellipse_at_top_right,black_20%,transparent_70%)]" />

      <div className="mx-auto grid max-w-site gap-10 px-4 pt-10 pb-14 sm:gap-12 sm:pt-14 sm:pb-16 md:pt-20 md:pb-24 lg:grid-cols-[1.05fr_1fr] lg:items-center lg:gap-16 lg:pt-24 lg:pb-28">
        <div>
          <p className="eyebrow mb-5">Safety</p>
          <h1 className="display text-[2.75rem] md:text-7xl">
            <MaskLines lines={["Safety is built in.", <span key="b" className="text-muted-foreground">Not bolted on.</span>]} />
          </h1>
          <motion.p
            initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.35, ease: EASE }}
            className="mt-5 max-w-xl text-base leading-relaxed text-muted-foreground sm:mt-6 sm:text-lg"
          >
            Our team checks every driver, car and fleet before their first ride. If anything expires, they stop taking rides until
            it&apos;s renewed.
          </motion.p>
          <ul className="mt-8 flex flex-wrap gap-2 sm:mt-10">
            {PROOF.map((p, i) => (
              <motion.li
                key={p.text}
                initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.5 + i * 0.08, ease: EASE }}
                className="inline-flex items-center gap-1.5 rounded-full border bg-card/60 px-3 py-1.5 text-xs sm:gap-2 sm:px-3.5 sm:py-2 sm:text-sm"
              >
                <p.icon className="size-3.5 text-primary sm:size-4" />{p.text}
              </motion.li>
            ))}
          </ul>
        </div>

        <VerificationCard />
      </div>
    </section>
  );
}

/** A driver's file as our team sees it: each check ticks in, then they're cleared to drive. */
function VerificationCard() {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.9, delay: 0.2, ease: EASE }}
      className="relative"
      aria-label="Example: a driver's verification checks, all passed"
      role="img"
    >
      <div aria-hidden className="absolute -inset-6 -z-10 rounded-[2.5rem] bg-primary/10 blur-3xl" />
      <div className="overflow-hidden rounded-3xl border bg-card/80 shadow-2xl backdrop-blur sm:rounded-[2rem]">
        <div className="flex items-center gap-3 border-b px-4 py-4 sm:px-6 sm:py-5">
          <span className="block shrink-0 rounded-full bg-primary p-[2px]">
            <span className="block rounded-full bg-card p-[2px]">
              <Image src="/drivers/jordan.jpg" alt="" width={44} height={44} className="block size-11 rounded-full object-cover" />
            </span>
          </span>
          <div className="min-w-0">
            <p className="truncate font-semibold">Jordan Ellis</p>
            <p className="truncate text-xs text-muted-foreground">Driver application</p>
          </div>
          <span className="ml-auto inline-flex shrink-0 items-center gap-1.5 rounded-full border border-primary/40 bg-primary/10 px-2.5 py-1 font-mono text-[11px] text-primary">
            <ShieldCheck className="size-3.5" />Reviewed
          </span>
        </div>

        <ul className="divide-y">
          {DOCS.map((d, i) => (
            <li key={d.label} className="flex items-center gap-3 px-4 py-3 sm:px-6 sm:py-3.5">
              <motion.span
                initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.4, delay: 0.7 + i * 0.22, ease: EASE }}
                className="grid size-6 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground"
              >
                <Check className="size-3.5" strokeWidth={3} />
              </motion.span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{d.label}</p>
                <p className="truncate text-xs text-muted-foreground">{d.detail}</p>
              </div>
              <motion.span
                initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.4, delay: 0.8 + i * 0.22 }}
                className="shrink-0 font-mono text-[11px] text-primary"
              >
                Verified
              </motion.span>
            </li>
          ))}
        </ul>

        <motion.div
          initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.8 + DOCS.length * 0.22, ease: EASE }}
          className="flex items-center gap-3 border-t border-primary/30 bg-primary/[0.08] px-4 py-4 sm:px-6"
        >
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground"><BadgeCheck className="size-5" /></span>
          <div className="min-w-0">
            <p className="text-sm font-semibold">Approved for dispatch</p>
            <p className="text-xs text-muted-foreground">Assigned an approved vehicle. Can now accept rides.</p>
          </div>
        </motion.div>
      </div>
    </motion.div>
  );
}

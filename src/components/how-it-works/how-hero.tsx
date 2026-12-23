"use client";

import Image from "next/image";
import { motion } from "motion/react";
import { ArrowDown, Building2, CarFront, ShieldCheck, UserRound } from "lucide-react";
import { EASE, MaskLines } from "@/components/landing/reveal";
import { cn } from "@/lib/utils";

const PATHS = [
  { href: "#riders", icon: UserRound, short: "Ride", label: "I want to ride", text: "Book an upfront-priced ride with a verified driver." },
  { href: "#drivers", icon: CarFront, short: "Drive", label: "I want to drive", text: "Apply, get verified and take jobs near you." },
  { href: "#fleets", icon: Building2, short: "Run a fleet", label: "I run a fleet", text: "List your vehicles and manage your drivers." },
];

export function HowHero() {
  return (
    <section className="dark relative isolate overflow-hidden bg-background text-foreground">
      <div aria-hidden className="absolute -top-40 right-0 -z-10 size-[42rem] rounded-full bg-primary/10 blur-[140px]" />
      <div aria-hidden className="absolute inset-0 -z-10 bg-[linear-gradient(color-mix(in_oklch,var(--foreground)_5%,transparent)_1px,transparent_1px),linear-gradient(90deg,color-mix(in_oklch,var(--foreground)_5%,transparent)_1px,transparent_1px)] [background-size:56px_56px] [mask-image:radial-gradient(ellipse_at_top_right,black_20%,transparent_70%)]" />

      <div className="mx-auto grid max-w-site gap-10 px-4 pt-10 pb-14 sm:gap-12 sm:pt-14 sm:pb-16 md:pt-20 md:pb-24 lg:grid-cols-[1.05fr_1fr] lg:items-center lg:gap-16 lg:pt-24 lg:pb-28">
        <div>
          <p className="eyebrow mb-5">How it works</p>
          <h1 className="display text-[2.75rem] md:text-7xl">
            <MaskLines lines={["One platform.", <span key="b" className="text-muted-foreground">Every ride verified.</span>]} />
          </h1>
          <motion.p
            initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.35, ease: EASE }}
            className="mt-5 max-w-xl text-base leading-relaxed text-muted-foreground sm:mt-6 sm:text-lg"
          >
            Riders book at an upfront price. Checked drivers and fleets do the driving. Rezerve checks everyone and handles the payment.
          </motion.p>

          <div className="mt-8 grid grid-cols-3 gap-2 sm:mt-10 sm:gap-3">
            {PATHS.map((p, i) => (
              <motion.a
                key={p.href}
                href={p.href}
                initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.5 + i * 0.08, ease: EASE }}
                className="group flex flex-col items-center gap-2 rounded-2xl border bg-card/60 px-2 py-3 text-center transition-colors hover:border-primary/50 hover:bg-card sm:items-stretch sm:gap-0 sm:p-4 sm:text-left"
              >
                <span className="flex items-center justify-between">
                  <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary/15 text-primary"><p.icon className="size-4" /></span>
                  <ArrowDown className="hidden size-4 text-muted-foreground transition-transform group-hover:translate-y-0.5 group-hover:text-foreground sm:block" />
                </span>
                <span className="min-w-0 sm:mt-4">
                  <span className="block text-xs font-semibold sm:hidden">{p.short}</span>
                  <span className="hidden text-sm font-semibold sm:block">{p.label}</span>
                  <span className="mt-1 hidden text-xs leading-relaxed text-muted-foreground sm:block">{p.text}</span>
                </span>
              </motion.a>
            ))}
          </div>
        </div>

        <PlatformDiagram />
      </div>
    </section>
  );
}

/** Rider ↔ Rezerve ↔ Drivers & fleets, with what flows between them. */
function PlatformDiagram() {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.9, delay: 0.2, ease: EASE }}
      className="relative rounded-3xl border bg-card/50 p-3.5 backdrop-blur sm:rounded-[2rem] sm:p-5 md:p-7"
      aria-label="How Rezerve connects riders with drivers and fleets"
      role="img"
    >
      <div className="grid gap-2 sm:gap-3">
        <Node
          icon={<UserRound className="size-5" />}
          title="Rider"
          lines={["Picks route, time and vehicle class", "Pays by card at booking"]}
        />
        <Flow down="Books & pays" up="Live updates & receipt" />
        <div className="relative overflow-hidden rounded-2xl border border-primary/40 bg-primary/[0.07] p-3.5 sm:p-4 md:p-5">
          <div className="flex items-center gap-3">
            <Image src="/brand/rezerve-mark.png" alt="" width={40} height={40} className="size-10 rounded-xl" />
            <div>
              <p className="font-semibold">Rezerve</p>
              <p className="text-xs text-muted-foreground">The platform in the middle</p>
            </div>
            <ShieldCheck className="ml-auto size-5 text-primary" />
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2 text-center text-[11px] sm:mt-4">
            {["Verifies everyone", "Matches each trip", "Takes payment"].map((t) => (
              <span key={t} className="rounded-lg border border-primary/20 bg-background/40 px-1.5 py-1.5 leading-tight text-muted-foreground sm:px-2 sm:py-2">{t}</span>
            ))}
          </div>
        </div>
        <Flow down="Sends the job" up="Accepts & drives" />
        <div className="grid grid-cols-2 gap-2 sm:gap-3">
          <Node compact icon={<CarFront className="size-5" />} title="Drivers" lines={["Verified license & record", "Ride pay + 100% of tips"]} short="Ride pay + all tips" />
          <Node compact icon={<Building2 className="size-5" />} title="Fleets" lines={["Approved vehicles", "Assign & pay drivers"]} short="Assign & pay drivers" />
        </div>
      </div>
    </motion.div>
  );
}

function Node({ icon, title, lines, compact, short }: { icon: React.ReactNode; title: string; lines: string[]; compact?: boolean; short?: string }) {
  return (
    <div className={cn("rounded-2xl border bg-background/60 p-3.5 sm:p-4", compact ? "max-sm:flex max-sm:items-center max-sm:gap-3" : "flex items-center gap-3 sm:gap-4")}>
      <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-muted sm:size-10">{icon}</span>
      <div className={cn("min-w-0", compact && "sm:mt-3")}>
        <p className="font-semibold">{title}</p>
        {short && <p className="mt-0.5 text-xs text-muted-foreground sm:hidden">{short}</p>}
        <ul className={cn("mt-1 space-y-0.5 text-xs text-muted-foreground", short && "hidden sm:block")}>
          {lines.map((l) => <li key={l}>{l}</li>)}
        </ul>
      </div>
    </div>
  );
}

/** Two-way connector between nodes: what goes down, what comes back up. */
function Flow({ down, up }: { down: string; up: string }) {
  return (
    <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 px-2">
      <span className="text-right font-mono text-[11px] text-muted-foreground">↓ {down}</span>
      <span className="relative h-8 w-px overflow-hidden bg-border sm:h-10">
        <motion.span
          className="absolute inset-x-0 h-4 bg-gradient-to-b from-transparent via-primary to-transparent"
          initial={{ top: "-40%" }} animate={{ top: "110%" }}
          transition={{ duration: 1.6, repeat: Infinity, ease: "linear" }}
        />
      </span>
      <span className="font-mono text-[11px] text-muted-foreground">{up} ↑</span>
    </div>
  );
}

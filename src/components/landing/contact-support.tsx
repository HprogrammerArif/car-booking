"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { ArrowRight, LifeBuoy, Mail, Phone, ShieldCheck, type LucideIcon } from "lucide-react";
import { ContactForm } from "@/components/common/contact-form";
import { BRAND } from "@/lib/config";
import { EASE, MaskLines, Reveal } from "./reveal";

const CHANNELS: { icon: LucideIcon; label: string; value: string; href: string; external?: boolean }[] = [
  { icon: Mail, label: "Email us", value: BRAND.supportEmail, href: `mailto:${BRAND.supportEmail}`, external: true },
  { icon: Phone, label: "Call us", value: BRAND.supportPhone, href: `tel:${BRAND.supportPhone.replace(/[^\d+]/g, "")}`, external: true },
  { icon: LifeBuoy, label: "Help center", value: "Answers on bookings, payments and drivers", href: "/help" },
  { icon: ShieldCheck, label: "During a ride", value: "Have your ride reference ready. In an emergency, call 911.", href: "/safety" },
];

/**
 * Left: the heading, a line of intro and the ways to reach us. Right: the message form in a
 * card, level with the heading, so the two columns read as one block.
 */
export function ContactSupport() {
  return (
    <section className="border-t bg-background py-12 md:py-20 lg:py-24">
      <div className="mx-auto grid max-w-site gap-10 px-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-16">
        <div className="min-w-0">
          <p className="eyebrow mb-5">08 — Contact &amp; support</p>
          <h2 className="display text-4xl md:text-6xl">
            <MaskLines lines={["Need a hand?", <span key="b" className="text-muted-foreground">We&apos;re here.</span>]} />
          </h2>
          <p className="mt-5 max-w-md text-muted-foreground md:mt-6">
            Questions about a booking, a payment, driving or your fleet? Reach us directly, or send a message.
          </p>

          <ul className="mt-8 divide-y border-y md:mt-10">
            {CHANNELS.map((c, i) => {
              const inner = (
                <>
                  <span className="grid size-10 shrink-0 place-items-center rounded-full bg-muted text-muted-foreground transition-colors duration-300 group-hover:bg-primary group-hover:text-primary-foreground">
                    <c.icon className="size-[18px]" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm text-muted-foreground">{c.label}</span>
                    <span className="mt-0.5 block font-medium leading-snug md:text-[17px]">{c.value}</span>
                  </span>
                  <ArrowRight className="size-5 shrink-0 text-muted-foreground transition-transform duration-300 group-hover:translate-x-1 group-hover:text-foreground" />
                </>
              );
              const cls = "group flex items-center gap-4 py-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:py-5";
              return (
                <motion.li
                  key={c.label}
                  initial={{ opacity: 0, y: 14 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: "-60px" }}
                  transition={{ duration: 0.6, delay: i * 0.08, ease: EASE }}
                >
                  {c.external ? (
                    <a href={c.href} className={cls}>{inner}</a>
                  ) : (
                    <Link href={c.href} className={cls}>{inner}</Link>
                  )}
                </motion.li>
              );
            })}
          </ul>
        </div>

        <Reveal delay={0.1} className="min-w-0">
          <div className="rounded-2xl border bg-card p-5 shadow-sm md:p-8">
            <h3 className="text-xl font-semibold tracking-tight md:text-2xl">Send us a message</h3>
            <p className="mt-1.5 text-sm text-muted-foreground">Pick a topic, tell us what&apos;s going on, and we&apos;ll reply by email.</p>
            <ContactForm idPrefix="home-" className="mt-6 rounded-none border-0 bg-transparent p-0 md:p-0" />
          </div>
        </Reveal>
      </div>
    </section>
  );
}

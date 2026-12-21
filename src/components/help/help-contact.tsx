import Link from "next/link";
import { ArrowRight, Hash, Mail, Phone, ShieldAlert } from "lucide-react";
import { Reveal } from "@/components/landing/reveal";
import { BRAND } from "@/lib/config";

/** The way out of the help center: a person, and 911 when it's urgent. */
export function HelpContact() {
  const tel = BRAND.supportPhone.replace(/[^\d+]/g, "");
  return (
    <section id="contact" className="scroll-mt-32 border-t bg-muted/40 py-14 sm:py-16 md:py-24">
      <div className="mx-auto max-w-site px-4">
        <div className="grid gap-8 lg:grid-cols-[1fr_1.3fr] lg:items-start lg:gap-16">
          <Reveal>
            <p className="eyebrow mb-4">Still need help?</p>
            <h2 className="display text-[2.25rem] md:text-5xl">Talk to a person.</h2>
            <p className="mt-4 max-w-md text-muted-foreground md:text-lg">
              Our support team can look up your booking, sort out a payment or reach your driver.
            </p>
            <p className="mt-6 flex items-start gap-3 rounded-2xl border bg-card p-4 text-sm">
              <Hash className="mt-0.5 size-4 shrink-0 text-brand-ink" />
              <span>
                <span className="font-medium">Have your ride reference ready.</span>
                <span className="block text-muted-foreground">It starts with RZV- and is at the top of every ride page and receipt.</span>
              </span>
            </p>
          </Reveal>

          <div className="grid gap-3">
            <Reveal delay={0.06} className="grid gap-3 sm:grid-cols-2">
              <a href={`mailto:${BRAND.supportEmail}`} className="group flex min-w-0 flex-col gap-4 rounded-2xl border bg-card p-5 transition-colors hover:border-primary/50 md:p-6">
                <span className="grid size-11 place-items-center rounded-2xl bg-primary/15 text-brand-ink"><Mail className="size-5" /></span>
                <span className="min-w-0">
                  <span className="block font-semibold">Email support</span>
                  <span className="block truncate text-sm text-muted-foreground">{BRAND.supportEmail}</span>
                </span>
                <span className="mt-auto inline-flex items-center gap-1.5 text-sm font-medium text-brand-ink">Write to us<ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" /></span>
              </a>
              <a href={`tel:${tel}`} className="group flex min-w-0 flex-col gap-4 rounded-2xl border bg-card p-5 transition-colors hover:border-primary/50 md:p-6">
                <span className="grid size-11 place-items-center rounded-2xl bg-primary/15 text-brand-ink"><Phone className="size-5" /></span>
                <span className="min-w-0">
                  <span className="block font-semibold">Call support</span>
                  <span className="block truncate text-sm text-muted-foreground">{BRAND.supportPhone}</span>
                </span>
                <span className="mt-auto inline-flex items-center gap-1.5 text-sm font-medium text-brand-ink">Call now<ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" /></span>
              </a>
            </Reveal>
            <Reveal delay={0.12} className="flex flex-col gap-4 rounded-2xl border border-destructive/30 bg-destructive/[0.06] p-5 sm:flex-row sm:items-center md:p-6">
              <ShieldAlert className="size-6 shrink-0 text-destructive" />
              <div className="min-w-0 flex-1">
                <p className="font-semibold">In danger? Call 911 first.</p>
                <p className="text-sm text-muted-foreground">Then contact us so we can help with everything that follows.</p>
              </div>
              <a href="tel:911" className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-full bg-destructive px-6 text-sm font-semibold text-white hover:bg-destructive/90">
                <Phone className="size-4" />Call 911
              </a>
            </Reveal>
            <p className="text-sm text-muted-foreground">
              Looking for how we keep rides safe? <Link href="/safety" className="font-medium text-brand-ink underline-offset-4 hover:underline">Read about safety</Link>.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

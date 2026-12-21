import Link from "next/link";
import { ArrowRight, ArrowUpRight, Building2, CarFront, Hash, LifeBuoy, ListChecks, Mail, Phone, RotateCcw, ShieldAlert, UserRound, XCircle } from "lucide-react";
import { ContactForm } from "@/components/common/contact-form";
import { MaskLines, Reveal } from "@/components/landing/reveal";
import { BRAND } from "@/lib/config";

const tel = BRAND.supportPhone.replace(/[^\d+]/g, "");

const CHANNELS = [
  { icon: Mail, title: "Email support", text: BRAND.supportEmail, href: `mailto:${BRAND.supportEmail}`, cta: "Write to us" },
  { icon: Phone, title: "Call support", text: BRAND.supportPhone, href: `tel:${tel}`, cta: "Call now" },
  { icon: LifeBuoy, title: "Help center", text: "Most answers are a search away", href: "/help", cta: "Search help" },
];

const SHORTCUTS = [
  { icon: ListChecks, label: "My rides", href: "/dashboard/customer?view=rides" },
  { icon: XCircle, label: "Cancel a ride", href: "/help#cancel-ride" },
  { icon: RotateCcw, label: "Refund timing", href: "/help#refund-timing" },
  { icon: CarFront, label: "Find my driver", href: "/help#find-my-driver" },
];

export function ContactHero() {
  return (
    <>
      <section className="dark relative isolate overflow-hidden bg-background text-foreground">
        <div aria-hidden className="absolute -top-40 right-1/4 -z-10 size-[38rem] rounded-full bg-primary/10 blur-[140px]" />
        <div className="mx-auto max-w-site px-4 pt-10 pb-24 sm:pt-14 md:pt-20 md:pb-32">
          <p className="eyebrow mb-4 sm:mb-5">Contact</p>
          <h1 className="display text-[2.75rem] md:text-7xl">
            <MaskLines lines={["We're here", <span key="b" className="text-muted-foreground">to help.</span>]} />
          </h1>
          <p className="mt-5 max-w-xl text-muted-foreground md:mt-6 md:text-lg">
            Questions about a ride, a payment, driving or your fleet? Reach our support team the way that suits you.
          </p>
        </div>
      </section>
      <div className="relative z-10 mx-auto -mt-14 max-w-site px-4 md:-mt-16">
        <ul className="grid gap-3 md:grid-cols-3 md:gap-4">
          {CHANNELS.map((c) => {
            const inner = (
              <>
                <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-primary/15 text-brand-ink transition-colors group-hover:bg-primary group-hover:text-primary-foreground"><c.icon className="size-5" /></span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{c.title}</span>
                  <span className="block truncate text-sm text-muted-foreground">{c.text}</span>
                </span>
                <span className="hidden items-center gap-1 text-sm font-medium text-brand-ink md:mt-auto md:flex">{c.cta}<ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" /></span>
                <ArrowRight aria-hidden className="size-4 shrink-0 text-muted-foreground md:hidden" />
              </>
            );
            const cls = "group flex h-full items-center gap-4 rounded-2xl border bg-card p-4 shadow-sm transition-[border-color,box-shadow] hover:border-primary/50 hover:shadow-md md:flex-col md:items-start md:p-6";
            return <li key={c.title}>{c.href.startsWith("/") ? <Link href={c.href} className={cls}>{inner}</Link> : <a href={c.href} className={cls}>{inner}</a>}</li>;
          })}
        </ul>
      </div>
    </>
  );
}

export function ContactMain() {
  return (
    <section className="mx-auto max-w-site px-4 py-12 md:py-20">
      <div className="grid gap-10 lg:grid-cols-[1fr_1.4fr] lg:gap-16">
        {/* The form comes first on phones; the tips sit beside it on desktop. */}
        <Reveal className="min-w-0 lg:order-2">
          <p className="eyebrow mb-3">Send us a message</p>
          <h2 className="mb-6 text-2xl font-semibold tracking-tight md:text-3xl">Tell us what&apos;s going on.</h2>
          <ContactForm className="shadow-sm" />
        </Reveal>

        <div className="space-y-8 lg:order-1">
          <Reveal>
            <p className="eyebrow mb-4">Before you write</p>
            <ul className="space-y-3">
              <li className="flex gap-3 rounded-2xl border bg-card p-4">
                <Hash className="mt-0.5 size-5 shrink-0 text-brand-ink" />
                <span className="text-sm"><span className="font-medium">Add your ride reference.</span><span className="block text-muted-foreground">It starts with RZV- and is at the top of every ride page and receipt.</span></span>
              </li>
              <li className="flex gap-3 rounded-2xl border bg-card p-4">
                <UserRound className="mt-0.5 size-5 shrink-0 text-brand-ink" />
                <span className="text-sm"><span className="font-medium">Write from the email you booked with.</span><span className="block text-muted-foreground">So we can find your account and rides straight away.</span></span>
              </li>
            </ul>
          </Reveal>

          <Reveal delay={0.05}>
            <p className="eyebrow mb-4">Quick answers</p>
            <ul className="grid grid-cols-2 gap-2">
              {SHORTCUTS.map((s) => (
                <li key={s.label}>
                  <Link href={s.href} className="flex min-h-12 items-center gap-2.5 rounded-xl border bg-card px-3.5 text-sm font-medium transition-colors hover:border-primary/50">
                    <s.icon className="size-4 shrink-0 text-muted-foreground" />{s.label}
                  </Link>
                </li>
              ))}
            </ul>
          </Reveal>

          <Reveal delay={0.1} className="flex flex-col gap-4 rounded-2xl border border-destructive/30 bg-destructive/[0.06] p-5 sm:flex-row sm:items-center">
            <ShieldAlert className="size-6 shrink-0 text-destructive" />
            <div className="min-w-0 flex-1">
              <p className="font-semibold">In danger? Call 911 first.</p>
              <p className="text-sm text-muted-foreground">Then let us know so we can help with what follows.</p>
            </div>
            <a href="tel:911" className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-full bg-destructive px-6 text-sm font-semibold text-white hover:bg-destructive/90">
              <Phone className="size-4" />Call 911
            </a>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

export function ContactPartners() {
  return (
    <section className="border-t bg-muted/40 py-12 md:py-16">
      <div className="mx-auto flex max-w-site flex-col gap-6 px-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 className="text-xl font-semibold tracking-tight md:text-2xl">Driving or running a fleet?</h2>
          <p className="mt-1 text-muted-foreground">Apply online. Our team reviews every application.</p>
        </div>
        <div className="grid gap-2 sm:grid-cols-2 md:flex">
          <Link href="/drivers/register" className="inline-flex h-12 items-center justify-center gap-2 rounded-full border bg-card px-6 text-sm font-medium transition-colors hover:border-primary/50">
            <UserRound className="size-4" />Drive with us<ArrowUpRight className="size-4 text-muted-foreground" />
          </Link>
          <Link href="/providers/register" className="inline-flex h-12 items-center justify-center gap-2 rounded-full border bg-card px-6 text-sm font-medium transition-colors hover:border-primary/50">
            <Building2 className="size-4" />Register your fleet<ArrowUpRight className="size-4 text-muted-foreground" />
          </Link>
        </div>
      </div>
    </section>
  );
}

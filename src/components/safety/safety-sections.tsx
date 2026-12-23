import Link from "next/link";
import {
  ArrowRight, BadgeCheck, BellRing, Building2, CarFront, Check, CircleSlash, CreditCard, FileCheck2, LifeBuoy, Mail, MapPin,
  Phone, Radio, ReceiptText, RefreshCw, ScanLine, Armchair, ShieldCheck, Smartphone, UserRound, UserRoundCheck, Tag, type LucideIcon,
} from "lucide-react";
import { Reveal } from "@/components/landing/reveal";
import { SectionHead } from "@/components/how-it-works/section-head";
import { buttonVariants } from "@/components/ui/button";
import { BRAND } from "@/lib/config";
import { VERIFICATION_CHECKS } from "@/lib/mock/content";
import { cn } from "@/lib/utils";

const SECTION = "scroll-mt-32 py-14 sm:py-16 md:py-24 lg:py-32";

/* ---------- 01: Before anyone drives ---------- */

const GROUP_LOOK: Record<string, { icon: LucideIcon; title: string; who: string }> = {
  Driver: { icon: UserRound, title: "Every driver", who: "Before their first job" },
  Vehicle: { icon: CarFront, title: "Every vehicle", who: "Before it's assigned to a driver" },
  Provider: { icon: Building2, title: "Every fleet", who: "Before its first ride" },
};

export function VerificationColumns() {
  return (
    <section id="checks" className={SECTION}>
      <div className="mx-auto max-w-site px-4">
        <SectionHead
          eyebrow="Before anyone drives"
          lines={["Checked by people,", "not just a form."]}
          intro="Drivers, cars and fleets upload their documents, and our team reviews every one before they go live."
        />
        <div className="grid gap-4 md:grid-cols-3">
          {VERIFICATION_CHECKS.map((g, i) => {
            const look = GROUP_LOOK[g.group];
            return (
              <Reveal key={g.group} delay={i * 0.08} className="flex flex-col rounded-3xl border bg-card p-5 sm:p-6 md:p-7">
                <div className="flex items-center gap-3">
                  <span className="grid size-11 place-items-center rounded-2xl bg-primary/15 text-brand-ink"><look.icon className="size-5" /></span>
                  <div>
                    <h3 className="font-semibold">{look.title}</h3>
                    <p className="text-xs text-muted-foreground">{look.who}</p>
                  </div>
                </div>
                <ul className="mt-5 flex-1 space-y-2.5 sm:mt-6 sm:space-y-3">
                  {g.items.map((item) => (
                    <li key={item} className="flex items-center gap-3 text-sm">
                      <span className="grid size-5 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground"><Check className="size-3" strokeWidth={3} /></span>
                      {item}
                    </li>
                  ))}
                </ul>
                <p className="mt-5 flex items-center gap-2 border-t pt-3 text-xs text-muted-foreground sm:mt-6 sm:pt-4">
                  <FileCheck2 className="size-4 shrink-0 text-brand-ink" />Reviewed by our team before approval
                </p>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/* ---------- 02: Checks that keep running ---------- */

const LIFECYCLE: { icon: LucideIcon; title: string; text: string; tone: "ok" | "warn" | "stop" | "back" }[] = [
  { icon: FileCheck2, title: "On file", text: "Each document's expiry date is recorded when it's approved.", tone: "ok" },
  { icon: BellRing, title: "Heads-up", text: "Drivers and fleets see a warning before anything lapses.", tone: "warn" },
  { icon: CircleSlash, title: "Expired", text: "The driver or vehicle is taken off dispatch automatically.", tone: "stop" },
  { icon: RefreshCw, title: "Renewed", text: "New document reviewed and approved: back on the road.", tone: "back" },
];

const TONE = {
  ok: "bg-primary/15 text-brand-ink",
  warn: "bg-amber-500/15 text-amber-700 dark:text-amber-400",
  stop: "bg-destructive/10 text-destructive",
  back: "bg-primary text-primary-foreground",
};

export function ExpiryWatch() {
  return (
    <section id="ongoing" className={cn(SECTION, "overflow-x-clip border-y bg-muted/40")}>
      <div className="mx-auto max-w-site px-4">
        <SectionHead
          eyebrow="Checks that keep running"
          lines={["Approved once", "isn't approved forever."]}
          intro="Licenses, insurance and inspections expire. We track every date, so nothing lapses unnoticed."
        />
        <div className="grid gap-8 lg:grid-cols-[1.4fr_1fr] lg:items-center lg:gap-12">
          <ol className="grid gap-3 sm:grid-cols-2">
            {LIFECYCLE.map((s, i) => (
              <Reveal key={s.title} delay={i * 0.08} className="relative flex gap-4 rounded-2xl border bg-card p-4 sm:block sm:p-5">
                <div className="flex shrink-0 items-center justify-between">
                  <span className={cn("grid size-10 place-items-center rounded-xl", TONE[s.tone])}><s.icon className="size-5" /></span>
                  <span className="hidden font-mono text-xs text-muted-foreground sm:inline">0{i + 1}</span>
                </div>
                <div className="min-w-0">
                  <h3 className="font-semibold sm:mt-4"><span className="mr-1.5 font-mono text-xs font-normal text-muted-foreground sm:hidden">0{i + 1}</span>{s.title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{s.text}</p>
                </div>
              </Reveal>
            ))}
          </ol>

          {/* What a fleet sees in its dashboard. */}
          <Reveal delay={0.2} className="relative min-w-0">
            <div aria-hidden className="absolute -inset-3 -z-10 rounded-[2.5rem] bg-primary/10 blur-2xl sm:-inset-6 sm:blur-3xl" />
            <div className="overflow-hidden rounded-3xl border bg-card shadow-xl" role="img" aria-label="Example: a fleet's document alerts">
              <div className="flex items-center justify-between border-b px-5 py-4">
                <div>
                  <p className="text-sm font-semibold">Document alerts</p>
                  <p className="text-xs text-muted-foreground">Metro Limo Co. · Fleet dashboard</p>
                </div>
                <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-xs font-medium text-amber-700 dark:text-amber-400">2 need attention</span>
              </div>
              <ul className="divide-y text-sm">
                <Alert dot="bg-amber-500" title="Camry · 7LPQ903" text="Insurance renews in 12 days" tag="Due soon" tagClass="bg-amber-500/15 text-amber-700 dark:text-amber-400" />
                <Alert dot="bg-destructive" title="A. Chen" text="Driver's license expired · Off dispatch" tag="Paused" tagClass="bg-destructive/10 text-destructive" />
                <Alert dot="bg-primary" title="Tahoe · 8KZM214" text="Inspection renewed and approved" tag="Active" tagClass="bg-primary/15 text-brand-ink" />
              </ul>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

function Alert({ dot, title, text, tag, tagClass }: { dot: string; title: string; text: string; tag: string; tagClass: string }) {
  return (
    <li className="flex items-center gap-3 px-5 py-3.5">
      <span className={cn("size-2 shrink-0 rounded-full", dot)} />
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium">{title}</p>
        <p className="truncate text-xs text-muted-foreground">{text}</p>
      </div>
      <span className={cn("shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium", tagClass)}>{tag}</span>
    </li>
  );
}

/* ---------- 03: On every ride ---------- */

const PROTECTIONS: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: UserRoundCheck, title: "Know who's coming", text: "Your driver's name, car and plate are on your ride page as soon as they accept." },
  { icon: Radio, title: "Live ride status", text: "Follow every step, from driver assigned to arrived, as it happens. No refreshing." },
  { icon: Tag, title: "Upfront price", text: "You see the fare before you book. No surge and no meter running." },
  { icon: CreditCard, title: "No cash in the car", text: "You pay by card when you book. Nothing to hand over in the car." },
  { icon: ReceiptText, title: "A record of every ride", text: "Driver, vehicle, route, times and fare are kept on a receipt you can print or save." },
  { icon: LifeBuoy, title: "Help when you need it", text: "Our support team is a message or a call away, before, during and after your ride." },
];

export function RideProtections() {
  return (
    <section id="every-ride" className={cn(SECTION, "dark bg-background text-foreground")}>
      <div className="mx-auto max-w-site px-4">
        <SectionHead
          eyebrow="On every ride"
          lines={["Protection that", "rides with you."]}
          intro="The checks happen before you book. These are the things you'll notice on the day."
        />
        <div className="grid gap-px overflow-hidden rounded-3xl border bg-border sm:grid-cols-2 lg:grid-cols-3">
          {PROTECTIONS.map((p, i) => (
            <Reveal key={p.title} delay={(i % 3) * 0.06} className="flex gap-4 bg-card p-5 sm:block sm:p-6 md:p-8">
              <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-primary/15 text-primary sm:size-11"><p.icon className="size-5" /></span>
              <div className="min-w-0">
                <h3 className="font-semibold sm:mt-5 sm:text-lg">{p.title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground sm:mt-2">{p.text}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ---------- 04: Ride smart ---------- */

const TIPS: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: MapPin, title: "Wait at the pickup point", text: "Stay at your terminal's pickup area until your driver arrives." },
  { icon: ScanLine, title: "Match the plate and car", text: "Check both against your ride page before you open the door." },
  { icon: UserRoundCheck, title: "Confirm the name", text: "Ask the driver who they're picking up, rather than saying your own name first." },
  { icon: Armchair, title: "Sit in the back", text: "It gives you and your driver personal space, and room to exit on either side." },
  { icon: ShieldCheck, title: "Buckle up", text: "Wear your seatbelt on every trip, however short." },
  { icon: Smartphone, title: "Keep your ride page open", text: "It shows your driver, car, live status and how to reach support." },
];

export function RideSmart() {
  return (
    <section id="tips" className={SECTION}>
      <div className="mx-auto max-w-site px-4">
        <SectionHead eyebrow="Ride smart" lines={["A few habits", "worth keeping."]} intro="Quick checks that make every pickup safer." />
        <ol className="grid gap-x-10 gap-y-2 md:grid-cols-2">
          {TIPS.map((t, i) => (
            <Reveal key={t.title} delay={(i % 2) * 0.06} className="flex gap-4 border-t py-5">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-muted"><t.icon className="size-5" /></span>
              <div className="min-w-0">
                <h3 className="font-semibold">{t.title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{t.text}</p>
              </div>
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  );
}

/* ---------- If something goes wrong ---------- */

export function SafetyHelp() {
  const tel = BRAND.supportPhone.replace(/[^\d+]/g, "");
  return (
    <section id="help" className={cn(SECTION, "border-t bg-muted/40")}>
      <div className="mx-auto max-w-site px-4">
        <SectionHead eyebrow="If something goes wrong" lines={["We're here.", "Here's how to reach us."]} />
        <div className="grid gap-4 lg:grid-cols-[1fr_1.2fr]">
          <Reveal className="flex flex-col justify-between gap-8 rounded-3xl border border-destructive/30 bg-destructive/[0.06] p-6 md:p-8">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full bg-destructive px-3 py-1 text-xs font-semibold uppercase tracking-wider text-white">
                <span className="size-1.5 rounded-full bg-white" />Emergency
              </span>
              <h3 className="mt-5 text-2xl font-semibold tracking-tight md:text-3xl">In danger? Call 911 first.</h3>
              <p className="mt-2 max-w-md text-muted-foreground">
                If you or someone else is at risk, contact emergency services right away. Then let us know, so we can help with everything that follows.
              </p>
            </div>
            <a href="tel:911" className={cn(buttonVariants({ size: "lg" }), "h-12 w-full rounded-full bg-destructive text-[15px] text-white hover:bg-destructive/90 sm:w-fit sm:px-8")}>
              <Phone className="size-4" />Call 911
            </a>
          </Reveal>

          <Reveal delay={0.08} className="rounded-3xl border bg-card p-6 md:p-8">
            <div className="flex items-center gap-3 sm:block">
              <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-primary/15 text-brand-ink sm:size-11"><LifeBuoy className="size-5" /></span>
              <h3 className="text-xl font-semibold tracking-tight sm:mt-5 sm:text-2xl">Report a problem</h3>
            </div>
            <p className="mt-2 text-muted-foreground">
              Something didn&apos;t feel right with a driver, a vehicle or a ride? Tell us what happened, with your ride reference if you have it, and our team will follow up.
            </p>
            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              <a href={`mailto:${BRAND.supportEmail}`} className="flex min-w-0 items-center gap-3 rounded-2xl border p-4 transition-colors hover:border-primary/50">
                <Mail className="size-5 shrink-0 text-brand-ink" />
                <span className="min-w-0"><span className="block text-xs text-muted-foreground">Email</span><span className="block truncate text-sm font-medium">{BRAND.supportEmail}</span></span>
              </a>
              <a href={`tel:${tel}`} className="flex min-w-0 items-center gap-3 rounded-2xl border p-4 transition-colors hover:border-primary/50">
                <Phone className="size-5 shrink-0 text-brand-ink" />
                <span className="min-w-0"><span className="block text-xs text-muted-foreground">Phone</span><span className="block truncate text-sm font-medium">{BRAND.supportPhone}</span></span>
              </a>
            </div>
            <div className="mt-6 flex flex-wrap gap-2 text-sm sm:gap-x-6 sm:gap-y-2">
              <Link href="/contact" className="inline-flex min-h-11 items-center gap-1.5 rounded-full border px-4 font-medium text-brand-ink hover:underline sm:min-h-0 sm:rounded-none sm:border-0 sm:px-0">Contact support<ArrowRight className="size-4" /></Link>
              <Link href="/help" className="inline-flex min-h-11 items-center gap-1.5 rounded-full border px-4 font-medium text-brand-ink hover:underline sm:min-h-0 sm:rounded-none sm:border-0 sm:px-0">Help center<ArrowRight className="size-4" /></Link>
            </div>
          </Reveal>
        </div>
        <p className="mt-6 flex items-center gap-2 text-sm text-muted-foreground"><BadgeCheck className="size-4 text-brand-ink" />Drivers and fleets can reach the same team about any rider or trip.</p>
      </div>
    </section>
  );
}

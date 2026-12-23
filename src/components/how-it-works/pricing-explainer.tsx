import { BadgeDollarSign, CalendarClock, CreditCard, HandCoins, RotateCcw } from "lucide-react";
import { Reveal } from "@/components/landing/reveal";
import { KM_PER_MILE } from "@/lib/format";
import { SectionHead } from "./section-head";

const usd = (n: number) => `$${n.toFixed(2)}`;
const EXAMPLE_MILES = 17;

/** How a fare is made, when the card is charged, refunds and tips. */
type Fare = { id: string; name: string; baseFare: number; perKm: number };

export function PricingExplainer({ example, classes }: { example: Fare; classes: Fare[] }) {
  const priced = classes.map((c) => ({ ...c, total: c.baseFare + EXAMPLE_MILES * c.perKm * KM_PER_MILE }));
  const max = Math.max(...priced.map((c) => c.total));
  const perMile = example.perKm * KM_PER_MILE;
  const distance = EXAMPLE_MILES * perMile;
  const total = example.baseFare + distance;

  return (
    <section id="pricing" className="dark scroll-mt-32 bg-background py-14 sm:py-16 text-foreground md:py-24 lg:py-32">
      <div className="mx-auto max-w-site px-4">
        <SectionHead
          eyebrow="Pricing"
          lines={["You see the price.", "Then you book."]}
          intro="No surge and no meter. You see the full price before you book, and pay by card when you do."
        />

        <div className="grid gap-4 lg:grid-cols-[1.1fr_1fr] lg:gap-6">
          {/* Fare example */}
          <Reveal className="flex flex-col rounded-3xl border bg-card p-6 md:p-8">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-sm font-medium"><BadgeDollarSign className="size-4 text-primary" />How a fare is built</span>
              <span className="rounded-full border px-2.5 py-1 font-mono text-[11px] text-muted-foreground">Example estimate</span>
            </div>
            <p className="mt-5 text-sm text-muted-foreground">
              {example.name} · LAX → Santa Monica Pier · {EXAMPLE_MILES} mi
            </p>
            <dl className="mt-6 space-y-3 font-mono text-sm">
              <div className="flex justify-between gap-4"><dt className="text-muted-foreground">Base fare</dt><dd>{usd(example.baseFare)}</dd></div>
              <div className="flex justify-between gap-4"><dt className="text-muted-foreground">{EXAMPLE_MILES} mi × {usd(perMile)}/mi</dt><dd>{usd(distance)}</dd></div>
              <div className="flex items-baseline justify-between gap-4 border-t pt-4 text-base font-semibold"><dt>Your price</dt><dd className="text-2xl">{usd(total)}</dd></div>
            </dl>
            <div className="mt-8 border-t pt-6">
              <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Same trip, every class</p>
              <ul className="mt-4 space-y-2.5">
                {priced.map((c) => (
                  <li key={c.id} className="grid grid-cols-[5.5rem_1fr_4.5rem] items-center gap-3 text-sm">
                    <span className={c.id === example.id ? "font-medium" : "text-muted-foreground"}>{c.name}</span>
                    <span className="h-1.5 overflow-hidden rounded-full bg-muted">
                      <span className={c.id === example.id ? "block h-full rounded-full bg-primary" : "block h-full rounded-full bg-foreground/25"} style={{ width: `${(c.total / max) * 100}%` }} />
                    </span>
                    <span className="text-right font-mono">{usd(c.total)}</span>
                  </li>
                ))}
              </ul>
            </div>
            <p className="mt-auto pt-6 text-xs leading-relaxed text-muted-foreground">
              Each vehicle class has a base fare and a rate per mile. A
              minimum fare applies to very short trips. The price you see before booking is the price you pay.
            </p>
          </Reveal>

          <div className="grid gap-4 lg:gap-6">
            <Reveal delay={0.08} className="rounded-3xl border bg-card p-6 md:p-7">
              <h3 className="flex items-center gap-2 font-semibold"><CreditCard className="size-4 text-primary" />When you&apos;re charged</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                You pay by card when you book. Depending on current settings that&apos;s the full fare, or a deposit now with the rest charged
                to the same card when the ride ends. Nothing else is added.
              </p>
            </Reveal>

            <Reveal delay={0.14} className="rounded-3xl border bg-card p-6 md:p-7">
              <h3 className="flex items-center gap-2 font-semibold"><RotateCcw className="size-4 text-primary" />Cancel &amp; refunds</h3>
              <div className="mt-4 overflow-hidden rounded-xl border text-sm">
                <div className="grid gap-1 border-b px-4 py-3 sm:grid-cols-[1fr_auto] sm:gap-4">
                  <span className="flex items-center gap-2"><CalendarClock className="size-3.5 shrink-0 text-muted-foreground" />Before a driver accepts</span>
                  <span className="pl-5.5 font-medium text-primary sm:pl-0">Full refund</span>
                </div>
                <div className="grid gap-1 px-4 py-3 sm:grid-cols-[1fr_auto] sm:gap-4">
                  <span className="flex items-center gap-2"><CalendarClock className="size-3.5 shrink-0 text-muted-foreground" />After a driver accepts</span>
                  <span className="pl-5.5 font-medium sm:pl-0 sm:text-right">Deposit share kept, rest refunded</span>
                </div>
              </div>
              <p className="mt-3 text-xs text-muted-foreground">Refunds reach your card in 5–10 business days.</p>
            </Reveal>

            <Reveal delay={0.2} className="flex items-start gap-4 rounded-3xl border border-primary/30 bg-primary/[0.06] p-6 md:p-7">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground"><HandCoins className="size-5" /></span>
              <div>
                <h3 className="font-semibold">Tips are optional, and all go to your driver</h3>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">Add one from the ride page after you arrive. It&apos;s kept separate from the fare.</p>
              </div>
            </Reveal>
          </div>
        </div>
      </div>
    </section>
  );
}

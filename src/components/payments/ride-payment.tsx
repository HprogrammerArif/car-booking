"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CreditCard, Heart, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { CardPayment } from "@/components/payments/card-payment";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { PaymentStart } from "@/lib/api/types";
import { startBalancePayment, startPayment, syncPayment, tipDriver } from "@/lib/bookings/actions";
import { money } from "@/lib/format";
import { cn } from "@/lib/utils";

const card = "rounded-2xl border bg-card p-5 md:p-6";

/**
 * Finishes paying from the ride page: the advance payment of a booking that
 * is still waiting for it, or the balance after the ride when the saved card
 * didn't go through.
 */
export function FinishPayment({ bookingId, kind, amountCents, note }: { bookingId: string; kind: "advance" | "balance"; amountCents: number; note: string }) {
  const router = useRouter();
  const [payment, setPayment] = useState<PaymentStart>();
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();

  return (
    <div className={cn(card, "border-primary/40")}>
      <h2 className="flex items-center gap-2 text-lg font-semibold"><CreditCard className="size-5" /> {kind === "advance" ? "Finish paying to book" : "Pay the rest of your fare"}</h2>
      <p className="mt-1 text-sm text-muted-foreground">{note}</p>
      {payment?.clientSecret ? (
        <CardPayment
          className="mt-4"
          clientSecret={payment.clientSecret}
          amountCents={payment.amountCents}
          label="Pay"
          returnPath={`/rides/${bookingId}?paid=1`}
          onPaid={async () => {
            await syncPayment(bookingId);
            toast.success(kind === "advance" ? "Paid. We're finding your driver." : "Paid. Thanks for riding with Rezerve.");
            router.refresh();
          }}
        />
      ) : (
        <>
          {error && <p role="alert" className="mt-3 text-sm text-destructive">{error}</p>}
          <Button
            className="mt-4 w-full sm:w-auto" size="lg" disabled={pending}
            onClick={() => start(async () => {
              const res = kind === "advance" ? await startPayment(bookingId) : await startBalancePayment(bookingId);
              if (!res.ok) { toast.error(res.error); return setError(res.error); }
              setPayment(res.payment);
            })}
          >
            {pending && <Loader2 aria-hidden className="size-4 animate-spin" />}
            Pay {money(amountCents)}
          </Button>
        </>
      )}
    </div>
  );
}

/** An optional tip after the ride. All of it goes to the driver. */
export function TipDriver({ bookingId, driverName, fareCents }: { bookingId: string; driverName: string; fareCents: number }) {
  const router = useRouter();
  // Small fares get whole dollars: 10% and 15% of $8 would both round to the same $1.
  const presets = fareCents < 2000
    ? [100, 200, 300].map((cents) => ({ key: `$${cents / 100}`, label: money(cents), sub: undefined as string | undefined, cents }))
    : [10, 15, 20].map((pct) => {
        const cents = Math.round((fareCents * pct) / 100 / 50) * 50;
        return { key: `${pct}%`, label: `${pct}%`, sub: money(cents), cents };
      });
  const [choice, setChoice] = useState<string>(presets[1].key);
  const picked = presets.find((p) => p.key === choice);
  const [custom, setCustom] = useState("");
  const [payment, setPayment] = useState<PaymentStart>();
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const amount = picked ? picked.cents : Math.round(Number(custom) * 100);
  const first = driverName.split(" ")[0];

  const done = () => {
    toast.success(`Thanks! ${first} gets all of it.`);
    router.refresh();
  };

  return (
    <div className={card}>
      <h2 className="flex items-center gap-2 text-lg font-semibold"><Heart className="size-5 text-rose-500" /> Tip {first}?</h2>
      <p className="mt-1 text-sm text-muted-foreground">Optional. 100% of your tip goes to your driver.</p>
      {payment?.clientSecret ? (
        <CardPayment className="mt-4" clientSecret={payment.clientSecret} amountCents={payment.amountCents} label="Tip" returnPath={`/rides/${bookingId}?paid=1`} onPaid={async () => { await syncPayment(bookingId); done(); }} />
      ) : (
        <>
          <div role="radiogroup" aria-label="Tip amount" className="mt-4 grid grid-cols-4 gap-2">
            {presets.map((p) => (
              <button key={p.key} type="button" role="radio" aria-checked={choice === p.key} onClick={() => setChoice(p.key)}
                className={cn("rounded-xl border px-2 py-2.5 text-center transition-colors", choice === p.key ? "border-primary bg-primary/10" : "hover:bg-muted")}>
                <span className="block text-sm font-semibold">{p.label}</span>
                {p.sub && <span className="block text-xs text-muted-foreground">{p.sub}</span>}
              </button>
            ))}
            <button type="button" role="radio" aria-checked={choice === "custom"} onClick={() => setChoice("custom")}
              className={cn("rounded-xl border px-2 py-2.5 text-sm font-semibold transition-colors", choice === "custom" ? "border-primary bg-primary/10" : "hover:bg-muted")}>
              Other
            </button>
          </div>
          {choice === "custom" && (
            <div className="mt-3 flex items-center gap-2">
              <span className="text-sm text-muted-foreground">$</span>
              <Input aria-label="Tip in dollars" type="number" inputMode="decimal" min={1} max={500} step={1} autoFocus value={custom} onChange={(e) => setCustom(e.target.value)} className="h-10 w-32" />
            </div>
          )}
          {error && <p role="alert" className="mt-3 text-sm text-destructive">{error}</p>}
          <Button
            className="mt-4 w-full sm:w-auto" size="lg" disabled={pending || !(amount >= 100)}
            onClick={() => start(async () => {
              setError(undefined);
              const res = await tipDriver(bookingId, amount);
              if (!res.ok) { toast.error(res.error); return setError(res.error); }
              if (res.paid) return done();
              setPayment(res.payment);
            })}
          >
            {pending && <Loader2 aria-hidden className="size-4 animate-spin" />}
            {amount >= 100 ? `Tip ${money(amount)}` : "Tip"}
          </Button>
        </>
      )}
    </div>
  );
}

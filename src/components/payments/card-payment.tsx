"use client";

import { useState } from "react";
import { loadStripe, type Stripe } from "@stripe/stripe-js";
import { Elements, PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js";
import { useTheme } from "next-themes";
import { FlaskConical, Loader2, Lock } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { money } from "@/lib/format";
import { STRIPE_KEY, stripeTestMode } from "@/lib/payments";
import { cn } from "@/lib/utils";

let stripePromise: Promise<Stripe | null> | null = null;
const getStripe = () => (stripePromise ??= loadStripe(STRIPE_KEY));

/**
 * Stripe's card form (also Apple Pay / Google Pay where available) for one
 * payment. `onPaid` runs once the card went through without leaving the page;
 * cards needing a bank check come back to `returnPath` after it.
 */
export function CardPayment({ clientSecret, amountCents, label, returnPath, onPaid, sticky, className }: {
  clientSecret: string;
  amountCents: number;
  /** e.g. "Pay now". The amount is added. */
  label: string;
  returnPath: string;
  onPaid: () => Promise<void> | void;
  /** On phones, pin the pay button to the bottom of the screen. */
  sticky?: { caption: string };
  className?: string;
}) {
  const { resolvedTheme } = useTheme();
  return (
    <Elements
      stripe={getStripe()}
      options={{
        clientSecret,
        appearance: {
          theme: resolvedTheme === "dark" ? "night" : "stripe",
          variables: { borderRadius: "12px", fontFamily: "inherit" },
        },
      }}
    >
      <PayForm amountCents={amountCents} label={label} returnPath={returnPath} onPaid={onPaid} sticky={sticky} className={className} />
    </Elements>
  );
}

function PayForm({ amountCents, label, returnPath, onPaid, sticky, className }: {
  amountCents: number; label: string; returnPath: string; onPaid: () => Promise<void> | void; sticky?: { caption: string }; className?: string;
}) {
  const stripe = useStripe();
  const elements = useElements();
  const [ready, setReady] = useState(false);
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState<string>();

  async function pay(e: React.FormEvent) {
    e.preventDefault();
    if (!stripe || !elements) return;
    setPaying(true);
    setError(undefined);
    const { error: failed, paymentIntent } = await stripe.confirmPayment({
      elements,
      redirect: "if_required",
      confirmParams: { return_url: new URL(returnPath, window.location.origin).toString() },
    });
    if (failed) {
      const msg = failed.message ?? "Your card couldn't be charged. Try another card.";
      setError(msg);
      // Stripe already marks an incomplete card on the form itself.
      if (failed.type !== "validation_error") toast.error(msg);
      setPaying(false);
      return;
    }
    if (paymentIntent && (paymentIntent.status === "succeeded" || paymentIntent.status === "processing")) {
      await onPaid();
      return; // keep the spinner while the page moves on
    }
    setError("The payment didn't finish. Please try again.");
    toast.error("The payment didn't finish. Please try again.");
    setPaying(false);
  }

  const button = (
    <Button type="submit" size="lg" className={cn("text-base", sticky ? "shrink-0 px-6 md:w-full" : "w-full")} disabled={!stripe || !ready || paying}>
      {paying ? <Loader2 aria-hidden className="size-4 animate-spin" /> : <Lock aria-hidden className="size-4" />}
      {paying ? "Paying..." : `${label} ${money(amountCents)}`}
    </Button>
  );

  return (
    <form onSubmit={pay} className={cn("space-y-4", className)}>
      {stripeTestMode && (
        <p role="note" className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm">
          <FlaskConical aria-hidden className="mt-0.5 size-4 shrink-0" />
          <span>
            <span className="block font-medium">Test mode: no real charges</span>
            Card <span className="whitespace-nowrap font-mono font-medium">4242 4242 4242 4242</span>, any future date, any CVC.
          </span>
        </p>
      )}
      <div className="min-h-[180px]">
        {!ready && <div className="h-[180px] animate-pulse rounded-xl bg-muted" aria-hidden />}
        {/* Rides are in the US: start there, not on the visitor's own country (riders can still change it). */}
        <PaymentElement onReady={() => setReady(true)} options={{ layout: "tabs", defaultValues: { billingDetails: { address: { country: "US" } } } }} />
      </div>
      {error && <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
      <p className="flex items-center gap-1.5 text-xs text-muted-foreground"><Lock aria-hidden className="size-3" /> Secured by Stripe. Your card details never touch our servers.</p>
      {sticky ? (
        <div data-sticky-cta className="fixed inset-x-0 bottom-0 z-40 flex items-center gap-4 border-t bg-background/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-8px_24px_-12px_rgb(0_0_0/0.15)] backdrop-blur-md md:static md:z-auto md:block md:border-0 md:bg-transparent md:p-0 md:shadow-none md:backdrop-blur-none">
          <div className="min-w-0 flex-1 md:hidden">
            <p className="truncate text-xs text-muted-foreground">{sticky.caption}</p>
            <p className="text-lg font-semibold leading-tight">{money(amountCents)}</p>
          </div>
          {button}
        </div>
      ) : button}
    </form>
  );
}

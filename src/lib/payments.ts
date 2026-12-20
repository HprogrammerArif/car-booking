import type { Booking, PaymentConfig } from "@/lib/api/types";

/** Stripe's smallest US card charge (mirrors the API). */
const MIN_CHARGE_CENTS = 50;

export const STRIPE_KEY = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? "";

/** A Stripe test key: no real money moves, and the card form says so. Goes away with a live key. */
export const stripeTestMode = STRIPE_KEY.startsWith("pk_test_");

/** Online payment needs the API connected to Stripe and the browser key. */
export const paymentsOn = (config: PaymentConfig | null) => !!config?.connected && !!STRIPE_KEY;

export type PayNow = { mode: "FULL" | "DEPOSIT"; percent: number; nowCents: number; laterCents: number };

/** What a new booking at this fare costs now, and after the ride (same rule as the API). */
export function payNowFor(fareCents: number, config: PaymentConfig): PayNow {
  if (!config.partialPaymentEnabled) return { mode: "FULL", percent: 100, nowCents: fareCents, laterCents: 0 };
  const now = Math.min(fareCents, Math.max(MIN_CHARGE_CENTS, Math.round((fareCents * config.depositPercent) / 100)));
  return { mode: "DEPOSIT", percent: config.depositPercent, nowCents: now, laterCents: fareCents - now };
}

/** A booking's money so far: what was paid, refunded and tipped. */
export function paymentTotals(b: Booking) {
  const ride = (b.payments ?? []).filter((p) => p.kind !== "TIP");
  const paid = ride.reduce((s, p) => s + p.capturedCents, 0);
  const refunded = ride.reduce((s, p) => s + p.refundedCents, 0);
  const advance = ride.filter((p) => p.kind === "ADVANCE").reduce((s, p) => s + p.capturedCents, 0);
  const balance = ride.filter((p) => p.kind === "BALANCE").reduce((s, p) => s + p.capturedCents, 0);
  const fare = b.finalFareCents ?? b.quotedFareCents;
  return { paid, refunded, advance, balance, net: paid - refunded, due: Math.max(0, fare - paid), tip: b.tip?.amountCents ?? 0 };
}

/** What cancelling now would refund (mirrors the API): all before a driver accepts, else all but the deposit share. */
export function refundIfCancelled(b: Booking) {
  const { net } = paymentTotals(b);
  const free = ["PENDING", "SEARCHING", "AWAITING_PROVIDER"].includes(b.status);
  const keep = free ? 0 : Math.min(net, Math.round((b.quotedFareCents * (b.depositPercent ?? 0)) / 100));
  return { refund: net - keep, keep };
}

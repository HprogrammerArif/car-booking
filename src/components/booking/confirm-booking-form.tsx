"use client";

import { useActionState, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CreditCard, Loader2, Lock, RefreshCw, Timer } from "lucide-react";
import { CardPayment } from "@/components/payments/card-payment";
import { PhoneInput } from "@/components/common/phone-input";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { createBooking, syncPayment } from "@/lib/bookings/actions";
import { money } from "@/lib/format";
import type { PayNow } from "@/lib/payments";
import { useErrorToast } from "@/lib/use-error-toast";
import { tidyFlight } from "@/lib/ride-extras";
import { draftToParams } from "@/lib/booking";
import type { BookingDraft, ReturnDraft } from "@/types";
import { PickupTerms } from "./pickup-terms";
import { ReturnRide, type ReturnState } from "./return-ride";

/**
 * Books the quoted ride. The price comes from the signed quote, so it can't be changed here.
 * With online payment on (`pay`), booking then opens the card form for what's due now: the
 * full fare, or the deposit with the balance charged after the ride.
 * On phones the button sits in a bar pinned to the bottom of the screen, with the price
 * beside it, so the rider can read the trip above and confirm without hunting for it.
 */
export function ConfirmBookingForm({ quoteToken, fareLabel, fareCents, pay, heldForMs, tripKey, loginHref, airport, pickupTerms, draft, returnTrip, returnPay }: {
  /** The trip as booked so far, for "Add a ride back" to change. */
  draft: BookingDraft;
  /** The ride back: null for rides that can't have one (hourly). */
  returnTrip: ReturnState | null;
  /** What's due now for the ride back, with online payment on. */
  returnPay: PayNow | null;
  /** The pickup is an airport: ask for the arrival flight. */
  airport?: boolean;
  /** Free waiting and the airport meeting point, as admins set them. */
  pickupTerms?: { wait?: string; meet?: string };
  quoteToken: string; fareLabel: string; fareCents: number; pay: PayNow | null;
  /** How long this price is still good for, measured on the server when the page was made. */
  heldForMs?: number;
  /** Identifies this trip, so details saved before logging in are only restored for the same one. */
  tripKey: string;
  /** Set for guests: the button saves what they typed and sends them here to log in or sign up. */
  loginHref?: string;
}) {
  const router = useRouter();
  const [state, action, pending] = useActionState(createBooking, undefined);
  useErrorToast(state);
  const back = returnTrip?.open ? returnTrip : null;
  const backQuote = back?.quote;
  // Both prices have to be good: count down the one that runs out first.
  const left = useCountdown(backQuote ? Math.min(heldForMs ?? Infinity, backQuote.heldForMs) : heldForMs);
  // Changing the ride back reloads the page's prices; the details typed below stay.
  const [changing, startChange] = useTransition();
  const changeReturn = (ret: ReturnDraft | undefined) => {
    setBackMissing(undefined);
    startChange(() => router.replace(`/book/review?${draftToParams({ ...draft, ret }).toString()}`, { scroll: false }));
  };
  const [backFlight, setBackFlight] = useState("");
  const [backMissing, setBackMissing] = useState<string>();
  const backRef = useRef<HTMLDivElement>(null);
  const expired = left === 0;
  const fresh = () => router.refresh();
  const [leaving, setLeaving] = useState(false);
  // Next keeps this page mounted but hidden while the rider logs in, and shows it
  // again when they come back: clear "leaving" as it hides, or the button stays busy.
  useLayoutEffect(() => () => setLeaving(false), []);
  // Back from logging in: what the rider typed before they left (null on the server).
  const saved = useSyncExternalStore(noSubscribe, () => readSavedDetails(tripKey), () => null);
  const [restored, setRestored] = useState(false);
  if (saved?.returnFlightNumber && !restored) { setRestored(true); setBackFlight(saved.returnFlightNumber); }

  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    // A ride back that was added but can't be booked yet: finish it or take it off first.
    if (back && !backQuote) {
      e.preventDefault();
      setBackMissing(back.problem ? "Fix the ride back, or remove it to book just this ride." : "Pick a date and time for your ride back, or remove it.");
      backRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    if (!loginHref) return;
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const text = (name: string) => String(form.get(name) ?? "");
    saveDetails({
      tripKey,
      forSomeone: form.get("forSomeone") === "on",
      passengerName: text("passengerName"),
      passengerPhone: text("passengerPhone"),
      notes: text("notes"),
      flightNumber: text("flightNumber"),
      returnFlightNumber: backFlight,
    });
    setLeaving(true);
    router.push(loginHref);
  };
  const busy = pending || leaving || changing;
  const totalCents = fareCents + (backQuote?.fareCents ?? 0);
  const dueNow = (pay?.nowCents ?? fareCents) + (backQuote ? (returnPay?.nowCents ?? backQuote.fareCents) : 0);
  const caption = pay?.mode === "DEPOSIT" ? `${pay.percent}% deposit now` : fareLabel;

  if (state?.ok && state.payment.clientSecret) {
    const { bookingId } = state;
    return (
      <section className="h-fit space-y-4 rounded-2xl border bg-card p-5 md:sticky md:top-24 md:p-6">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-semibold"><CreditCard className="size-5" /> Pay to confirm</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Your ride is held for 30 minutes. It goes to drivers as soon as this payment is through.
          </p>
        </div>
        <PayBreakdown pay={pay} fareCents={fareCents} />
        {state.returnRide && state.returnRide.amountDueNowCents > 0 && (
          <p className="rounded-lg bg-muted px-3 py-2 text-sm">
            Two payments on this card: {money(state.payment.amountCents)} now for your ride there, then {money(state.returnRide.amountDueNowCents)} for your ride back as soon as this goes through.
          </p>
        )}
        <CardPayment
          clientSecret={state.payment.clientSecret}
          amountCents={state.payment.amountCents}
          label="Pay"
          returnPath={`/rides/${bookingId}?paid=1`}
          sticky={{ caption }}
          onPaid={async () => {
            await syncPayment(bookingId);
            router.push(`/rides/${bookingId}?paid=1`);
          }}
        />
      </section>
    );
  }

  return (
    <form action={action} onSubmit={onSubmit} className="h-fit space-y-4 rounded-2xl border bg-card p-5 md:sticky md:top-24 md:p-6">
      <input type="hidden" name="quoteToken" value={quoteToken} />
      {backQuote && <input type="hidden" name="returnQuoteToken" value={backQuote.quoteToken} />}
      {backQuote && back?.airport && <input type="hidden" name="returnFlightNumber" value={backFlight} />}
      <div>
        <h2 className="text-lg font-semibold">Confirm your booking</h2>
        <p className="mt-1 flex items-start gap-2 text-sm text-muted-foreground">
          <Lock className="mt-0.5 size-4 shrink-0" />
          {!pay
            ? "You pay your driver after the ride. No card is needed to book."
            : pay.mode === "FULL"
              ? "You pay the full fare now, securely by card. Cancel before a driver accepts for a full refund."
              : `You pay a ${pay.percent}% deposit now. The rest goes on the same card when the ride ends. Cancel before a driver accepts for a full refund.`}
        </p>
      </div>
      {backQuote ? (
        <TwoRides fareLabel={fareLabel} thereCents={fareCents} backCents={backQuote.fareCents} pay={pay} returnPay={returnPay} />
      ) : (
        <>
          <div className="hidden border-y py-3 md:block">
            <div className="flex items-baseline justify-between">
              <span className="text-sm">{fareLabel}</span>
              <span className="text-xl font-semibold">{money(fareCents)}</span>
            </div>
            {pay && <PayBreakdown pay={pay} fareCents={fareCents} className="mt-2" />}
          </div>
          {pay && <PayBreakdown pay={pay} fareCents={fareCents} className="md:hidden" />}
        </>
      )}
      {left !== undefined && <PriceHold left={left} fareCents={totalCents} onRefresh={fresh} />}
      {returnTrip && (
        <div ref={backRef} className="scroll-mt-24">
          <ReturnRide
            state={returnTrip} categoryName={fareLabel} pending={changing} go={changeReturn}
            flight={backFlight} onFlightChange={setBackFlight} highlight={backMissing}
          />
        </div>
      )}
      {/* Remounts with the saved details once they're read in the browser. */}
      <TripDetails key={saved ? "saved" : "new"} initial={saved} airport={airport} terms={pickupTerms} />
      {state && !state.ok && <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{state.error}</p>}
      <p className="text-xs text-muted-foreground">By booking you agree to the <a href="/terms" target="_blank" className="underline underline-offset-4">terms</a>. You can cancel from the ride page before your ride starts.</p>

      <div data-sticky-cta className="fixed inset-x-0 bottom-0 z-40 flex items-center gap-4 border-t bg-background/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-8px_24px_-12px_rgb(0_0_0/0.15)] backdrop-blur-md md:static md:z-auto md:block md:border-0 md:bg-transparent md:p-0 md:shadow-none md:backdrop-blur-none">
        <div className="min-w-0 flex-1 md:hidden">
          <p className="truncate text-xs text-muted-foreground">{pay ? (pay.mode === "DEPOSIT" ? `Due now · ${pay.percent}% deposit` : "Due now") : backQuote ? "Both rides" : fareLabel}</p>
          <p className="text-lg font-semibold leading-tight">{money(dueNow)}</p>
          {left !== undefined && !expired && <p className={`text-[11px] tabular-nums ${left <= 60 ? "font-medium text-amber-700 dark:text-amber-400" : "text-muted-foreground"}`}>Price held {clock(left)}</p>}
        </div>
        {expired ? (
          <Button type="button" size="lg" onClick={fresh} className="shrink-0 px-6 text-base md:w-full">
            <RefreshCw aria-hidden className="size-4" /> Get a fresh price
          </Button>
        ) : (
          <Button type="submit" size="lg" className="shrink-0 px-6 text-base md:w-full" disabled={busy}>
            {busy && <Loader2 aria-hidden className="size-4 animate-spin" />}
            {pending ? "Booking..." : pay ? "Continue to payment" : backQuote ? "Confirm both rides" : "Confirm booking"}
          </Button>
        )}
      </div>
      {loginHref && (
        <p className="text-center text-xs text-muted-foreground">
          Next, log in or create a free account. We&apos;ll bring you straight back here.
        </p>
      )}
    </form>
  );
}

/** The arrival flight (airport pickups), booking for someone else, and notes for the driver. */
function TripDetails({ initial, airport, terms }: { initial: SavedDetails | null; airport?: boolean; terms?: { wait?: string; meet?: string } }) {
  const [forSomeone, setForSomeone] = useState(initial?.forSomeone ?? false);
  const [passengerPhone, setPassengerPhone] = useState(initial?.passengerPhone ?? "");
  const [flight, setFlight] = useState(initial?.flightNumber ?? "");
  const [flightError, setFlightError] = useState<string>();
  const checkFlight = () => {
    if (!flight.trim()) return setFlightError(undefined);
    const tidy = tidyFlight(flight);
    if (tidy) { setFlight(tidy); setFlightError(undefined); } else setFlightError("Enter your flight number like AA 1234.");
  };
  return (
    <>
      {terms && <PickupTerms {...terms} />}
      {airport && (
        <div className="space-y-1.5">
          <Label htmlFor="flightNumber">Arrival flight number <span className="font-normal text-muted-foreground">(recommended)</span></Label>
          <Input
            id="flightNumber" name="flightNumber" value={flight} maxLength={12} autoComplete="off" autoCapitalize="characters" spellCheck={false}
            placeholder="e.g. AA 1234" onChange={(e) => setFlight(e.target.value)} onBlur={checkFlight}
            aria-invalid={!!flightError} aria-describedby="flightNumber-hint" className="uppercase placeholder:normal-case"
          />
          {flightError
            ? <p id="flightNumber-hint" role="alert" className="text-xs text-destructive">{flightError}</p>
            : <p id="flightNumber-hint" className="text-xs text-muted-foreground">We share it with your driver so they can follow your flight and time your pickup to the landing. You can add or change it later on your ride page.</p>}
        </div>
      )}
      <div className="space-y-3 rounded-xl border p-3">
        <label className="flex cursor-pointer items-start gap-3 text-sm">
          <input type="checkbox" name="forSomeone" checked={forSomeone} onChange={(e) => setForSomeone(e.target.checked)} className="mt-0.5 size-4 accent-primary" />
          <span>
            <span className="font-medium">I&apos;m booking for someone else</span>
            <span className="block text-muted-foreground">Your driver gets their name and number. Booking emails still come to you.</span>
          </span>
        </label>
        {forSomeone && (
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="passengerName">Passenger&apos;s name</Label>
              <Input id="passengerName" name="passengerName" autoComplete="off" required maxLength={120} placeholder="e.g. Rosa Diaz" defaultValue={initial?.passengerName} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="passengerPhone">Their mobile</Label>
              <PhoneInput id="passengerPhone" value={passengerPhone} onChange={setPassengerPhone} />
              <input type="hidden" name="passengerPhone" value={passengerPhone} />
            </div>
          </div>
        )}
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="notes">Notes for your driver (optional)</Label>
        <Textarea id="notes" name="notes" rows={3} maxLength={500} placeholder="Gate code, terminal, luggage..." defaultValue={initial?.notes} />
      </div>
    </>
  );
}

/** What a guest typed, kept for the trip in this tab while they log in or sign up. */
type SavedDetails = { tripKey: string; forSomeone: boolean; passengerName: string; passengerPhone: string; notes: string; flightNumber?: string; returnFlightNumber?: string };
const SAVED_KEY = "rezerve:checkout-details";
const noSubscribe = () => () => {};

/** Read once per trip and kept, so every render sees the same object. */
let savedRead: { tripKey: string; value: SavedDetails | null } | undefined;

function saveDetails(details: SavedDetails) {
  savedRead = undefined;
  try {
    sessionStorage.setItem(SAVED_KEY, JSON.stringify(details));
  } catch {
    // Storage blocked (private mode): they just type it again.
  }
}

/** The details saved for this trip, if any. Taken out of storage on first read. */
function readSavedDetails(tripKey: string): SavedDetails | null {
  if (savedRead?.tripKey === tripKey) return savedRead.value;
  let value: SavedDetails | null = null;
  try {
    const raw = sessionStorage.getItem(SAVED_KEY);
    const parsed = raw ? (JSON.parse(raw) as SavedDetails) : null;
    if (parsed?.tripKey === tripKey) {
      value = parsed;
      sessionStorage.removeItem(SAVED_KEY);
    }
  } catch {
    value = null;
  }
  savedRead = { tripKey, value };
  return value;
}

/** Due now, and (deposit) what's charged after the ride. */
function PayBreakdown({ pay, fareCents, className }: { pay: PayNow | null; fareCents: number; className?: string }) {
  if (!pay) return null;
  return (
    <dl className={`space-y-1 text-sm ${className ?? ""}`}>
      <div className="flex justify-between font-medium"><dt>Due now{pay.mode === "DEPOSIT" ? ` (${pay.percent}% deposit)` : ""}</dt><dd>{money(pay.nowCents)}</dd></div>
      {pay.mode === "DEPOSIT" && <div className="flex justify-between text-muted-foreground"><dt>After the ride, same card</dt><dd>{money(pay.laterCents)}</dd></div>}
      {pay.mode === "DEPOSIT" && <div className="flex justify-between text-muted-foreground"><dt>Total fare</dt><dd>{money(fareCents)}</dd></div>}
    </dl>
  );
}

/** The ride there and the ride back, their total, and what's due now for both. */
function TwoRides({ fareLabel, thereCents, backCents, pay, returnPay }: { fareLabel: string; thereCents: number; backCents: number; pay: PayNow | null; returnPay: PayNow | null }) {
  const total = thereCents + backCents;
  const deposit = pay?.mode === "DEPOSIT";
  return (
    <dl className="space-y-1.5 border-y py-3 text-sm">
      <div className="flex justify-between gap-3"><dt className="min-w-0 truncate">Ride there · {fareLabel}</dt><dd className="tabular-nums">{money(thereCents)}</dd></div>
      <div className="flex justify-between gap-3"><dt className="min-w-0 truncate">Ride back · {fareLabel}</dt><dd className="tabular-nums">{money(backCents)}</dd></div>
      <div className="flex items-baseline justify-between gap-3 pt-1"><dt className="font-medium">Total</dt><dd className="text-xl font-semibold tabular-nums">{money(total)}</dd></div>
      {pay && (
        <div className="flex justify-between gap-3 font-medium">
          <dt>Due now{deposit ? ` (${pay.percent}% deposit on each)` : ""}</dt>
          <dd className="tabular-nums">{money(pay.nowCents + (returnPay?.nowCents ?? backCents))}</dd>
        </div>
      )}
      {deposit && <div className="flex justify-between gap-3 text-muted-foreground"><dt>After each ride, same card</dt><dd className="tabular-nums">{money(pay.laterCents + (returnPay?.laterCents ?? 0))}</dd></div>}
    </dl>
  );
}

/** Seconds left, counted down from `ms`; undefined until mounted (or without a hold), so server and client render alike. */
function useCountdown(ms?: number) {
  const [left, setLeft] = useState<number>();
  useEffect(() => {
    if (ms === undefined) return;
    const end = Date.now() + ms;
    const tick = () => setLeft(Math.max(0, Math.ceil((end - Date.now()) / 1000)));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [ms]);
  return left;
}

/** "14:05". */
const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

/**
 * How long the quoted price is held. Prices last 15 minutes; past that the
 * API refuses the booking, so say so before, and offer a fresh price after.
 */
function PriceHold({ left, fareCents, onRefresh }: { left: number; fareCents: number; onRefresh: () => void }) {
  if (left === 0) {
    return (
      <div role="alert" className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm">
        <Timer aria-hidden className="mt-0.5 size-4 shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="font-medium">This price has expired</p>
          <p className="text-muted-foreground">Prices are held for 15 minutes. Get a fresh one to book.</p>
          <button type="button" onClick={onRefresh} className="mt-2 inline-flex items-center gap-1.5 font-medium text-brand-ink hover:underline">
            <RefreshCw aria-hidden className="size-3.5" /> Get a fresh price
          </button>
        </div>
      </div>
    );
  }
  const soon = left <= 60;
  return (
    <p className={`flex items-center gap-2 text-sm ${soon ? "font-medium text-amber-700 dark:text-amber-400" : "text-muted-foreground"}`}>
      <Timer aria-hidden className="size-4 shrink-0" />
      <span>
        {soon ? "Book now to keep this price: " : `Your price of ${money(fareCents)} is held for `}
        {/* Read out once a minute at most, not every second. */}
        <span className="font-medium tabular-nums text-foreground" aria-hidden>{clock(left)}</span>
        <span className="sr-only">{Math.ceil(left / 60)} minutes</span>
      </span>
    </p>
  );
}

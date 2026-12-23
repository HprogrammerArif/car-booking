import Link from "next/link";
import { ArrowRight, Plane } from "lucide-react";
import type { FixedRoute } from "@/lib/api/types";
import { airportAddress, airportByCode } from "@/lib/airports";
import { money } from "@/lib/format";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";

/** /book with the route's airport as pickup and its area as drop-off, ready to pick a time. */
function bookHref(r: FixedRoute, categoryId: string) {
  const airport = airportByCode(r.airportCode);
  const q = new URLSearchParams({
    pickupCode: r.airportCode,
    pickup: airport ? airportAddress(airport) : r.airportCode,
    pickupLat: String(airport?.lat ?? r.airport.lat),
    pickupLng: String(airport?.lng ?? r.airport.lng),
    destination: r.areaName,
    destinationLat: String(r.area.lat),
    destinationLng: String(r.area.lng),
    categoryId,
  });
  return `/book?${q.toString()}`;
}

/**
 * "Fixed airport prices": popular routes at a set price, so a rider knows
 * the cost before typing an address. Hidden until an admin adds a route.
 */
export function AirportPrices({ routes }: { routes: FixedRoute[] }) {
  if (!routes.length) return null;
  return (
    <section aria-labelledby="airport-prices" className="border-b bg-background py-12 md:py-20">
      <div className="mx-auto max-w-site px-4">
        <div className="mb-8 max-w-2xl md:mb-10">
          <p className="eyebrow mb-4">Airport rides</p>
          <h2 id="airport-prices" className="display text-3xl md:text-5xl">Fixed airport prices.</h2>
          <p className="mt-3 text-muted-foreground">The price you see is the price you pay, whatever the traffic.</p>
        </div>
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {routes.map((r) => {
            const from = r.prices.reduce((a, b) => (b.fareCents < a.fareCents ? b : a));
            return (
              <li key={r.id} className="flex flex-col rounded-2xl border bg-card p-5">
                <p className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  <Plane aria-hidden className="size-3.5" /> {r.airportCode}{r.bothWays ? " · both ways" : ""}
                </p>
                <h3 className="mt-2 text-lg font-semibold tracking-tight">{r.name}</h3>
                <dl className="mt-3 flex-1 space-y-1.5 text-sm">
                  {r.prices.map((p) => (
                    <div key={p.categoryId} className="flex justify-between gap-4">
                      <dt className="text-muted-foreground">{p.categoryName}</dt>
                      <dd className="font-semibold tabular-nums">{money(p.fareCents)}</dd>
                    </div>
                  ))}
                </dl>
                <Link href={bookHref(r, from.categoryId)} className={cn(buttonVariants(), "mt-5 w-full rounded-full")}>
                  Book from {money(from.fareCents)} <ArrowRight aria-hidden className="size-4" />
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

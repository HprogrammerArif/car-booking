"use client";

import { createContext, useContext, useRef, useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { cn } from "@/lib/utils";

type RideUpdate = {
  pending: boolean;
  /** Only while a change to the route itself (drop-off, stops) is loading. */
  routePending: boolean;
  update: (changes: Record<string, string | null>) => void; retry: () => void };

/** Params that change the route, not just the price. */
const ROUTE_KEYS = new Set(["destination", "destinationLat", "destinationLng", "via", "pickupCode", "pickup", "pickupLat", "pickupLng"]);

const Ctx = createContext<RideUpdate | null>(null);

/** Lets controls on the page change the ride (bags, route) by updating the URL, so the server re-prices it. */
export function RideUpdateProvider({ query, children }: { query: string; children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();
  const [kind, setKind] = useState<"route" | "other">("other");
  // The URL asked for last: a second change made before the page re-renders builds on it, not on the stale query.
  const latest = useRef({ from: query, to: query });
  const update = (changes: Record<string, string | null>) => {
    setKind(Object.keys(changes).some((k) => ROUTE_KEYS.has(k)) ? "route" : "other");
    if (latest.current.from !== query) latest.current = { from: query, to: query };
    const p = new URLSearchParams(latest.current.to);
    for (const [k, v] of Object.entries(changes)) {
      if (v === null || v === "") p.delete(k);
      else p.set(k, v);
    }
    latest.current.to = p.toString();
    startTransition(() => router.replace(`${pathname}?${p.toString()}`, { scroll: false }));
  };
  const retry = () => {
    setKind("route");
    startTransition(() => router.refresh());
  };
  return <Ctx value={{ pending, routePending: pending && kind === "route", update, retry }}>{children}</Ctx>;
}

/** Null outside a provider, e.g. on the review page where the ride is read-only. */
export const useRideUpdate = () => useContext(Ctx);

/** Dims its children while a new price is loading. */
export function PendingDim({ children }: { children: React.ReactNode }) {
  const ctx = useRideUpdate();
  return (
    <div aria-busy={ctx?.pending || undefined} className={cn("space-y-4 transition-opacity", ctx?.pending && "pointer-events-none opacity-50")}>
      {children}
    </div>
  );
}

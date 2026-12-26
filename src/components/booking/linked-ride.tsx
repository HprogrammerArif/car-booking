import Link from "next/link";
import { ArrowLeftRight, ChevronRight } from "lucide-react";
import type { LinkedRide } from "@/lib/api/types";
import { BOOKING_STATUS } from "@/lib/format";

/**
 * The other half of a trip booked with a ride back: on the ride there, its ride
 * back; on the ride back, the ride there. Each has its own driver and status.
 * `when` is its pickup time on its own clock.
 */
export function LinkedRideCard({ ride, kind, when }: { ride: LinkedRide; kind: "back" | "there"; when: string }) {
  const unpaid = ride.status === "PENDING";
  const cancelled = ride.status === "CANCELLED";
  return (
    <Link
      href={`/rides/${ride.id}`}
      className="group flex items-center gap-3 rounded-2xl border bg-card p-4 transition-colors hover:border-foreground/30 md:p-5"
    >
      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary/15 text-brand-ink">
        <ArrowLeftRight aria-hidden className="size-4" />
      </span>
      <span className="min-w-0 flex-1 text-sm">
        <span className="flex flex-wrap items-baseline gap-x-2">
          <span className="font-semibold">{kind === "back" ? "Your ride back" : "Your ride there"}</span>
          <span className="font-mono text-xs text-muted-foreground">{ride.reference}</span>
        </span>
        <span className="block truncate text-muted-foreground">{when}</span>
        <span className="block truncate text-muted-foreground">{ride.pickupAddress} to {ride.dropoffAddress}</span>
        <span className={`mt-1 block text-xs font-medium ${unpaid ? "text-amber-700 dark:text-amber-400" : cancelled ? "text-muted-foreground" : "text-emerald-700 dark:text-emerald-400"}`}>
          {unpaid ? "Not paid yet. Open it to pay and confirm." : BOOKING_STATUS[ride.status]}
        </span>
      </span>
      <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
    </Link>
  );
}

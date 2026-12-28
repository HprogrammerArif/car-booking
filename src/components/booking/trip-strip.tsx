import Link from "next/link";
import { format, isValid, parseISO } from "date-fns";
import { CalendarDays, Users } from "lucide-react";
import { pickupZone, zonedInstant, zoneName } from "@/lib/pickup-time";
import type { BookingDraft } from "@/types";

/** "Tue, Dec 8 · 10:15 AM PST" on the pickup's clock, or "As soon as possible" for a ride now. */
export function tripWhen(draft: Pick<BookingDraft, "tripType" | "date" | "time" | "pickupLat" | "pickupLng">): string | undefined {
  if (draft.tripType === "immediate") return "As soon as possible";
  if (!draft.date) return undefined;
  const d = parseISO(`${draft.date}T${draft.time || "00:00"}`);
  if (!isValid(d)) return `${draft.date} ${draft.time ?? ""}`.trim();
  if (!draft.time) return format(d, "EEE, MMM d");
  const shown = format(d, "EEE, MMM d · h:mm a");
  // The zone only means something once the pickup, and so its clock, is chosen.
  if (draft.pickupLat === undefined || draft.pickupLng === undefined) return shown;
  const zone = pickupZone(draft.pickupLat, draft.pickupLng);
  return `${shown} ${zoneName(zone, zonedInstant(draft.date, draft.time, zone))}`;
}

/**
 * The ride in one compact card, for the top of a booking step on phones, so
 * where and when are on the first screen. Desktop shows the full summary beside.
 */
export function TripStrip({ draft, editHref, vehicleHref, className = "md:hidden" }: {
  draft: BookingDraft;
  editHref: string;
  /** "Change vehicle", on the review step. */
  vehicleHref?: string;
  className?: string;
}) {
  const when = tripWhen(draft);
  return (
    <section aria-label="Your trip" className={`rounded-2xl border bg-card p-4 ${className}`}>
      <div className="flex gap-3">
        <div aria-hidden className="flex flex-col items-center pt-1.5">
          <span className="size-2.5 rounded-full border-2 border-foreground" />
          <span className="my-1 w-px flex-1 bg-border" />
          <span className="size-2.5 rounded-[3px] bg-foreground" />
        </div>
        <dl className="min-w-0 flex-1 space-y-2 text-sm">
          <div><dt className="sr-only">Pickup</dt><dd className="line-clamp-2 font-medium">{draft.pickup || "—"}</dd></div>
          <div><dt className="sr-only">Destination</dt><dd className="line-clamp-2 font-medium">{draft.destination || (draft.tripType === "hourly" ? "As directed by the client" : "—")}</dd></div>
        </dl>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 border-t pt-3 text-xs text-muted-foreground">
        {when && <span className="inline-flex items-center gap-1.5"><CalendarDays aria-hidden className="size-3.5" />{when}</span>}
        <span className="inline-flex items-center gap-1.5"><Users aria-hidden className="size-3.5" />{draft.passengers} {draft.passengers === 1 ? "passenger" : "passengers"} · {draft.bags ?? 0} {draft.bags === 1 ? "bag" : "bags"}{draft.tripType === "hourly" && draft.hours ? ` · ${draft.hours} h` : ""}</span>
        <span className="ml-auto flex gap-3">
          {vehicleHref && <Link href={vehicleHref} className="font-medium text-foreground underline underline-offset-4">Change vehicle</Link>}
          <Link href={editHref} className="font-medium text-foreground underline underline-offset-4">Edit</Link>
        </span>
      </div>
    </section>
  );
}

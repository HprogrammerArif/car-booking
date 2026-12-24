import Link from "next/link";
import { CarFront } from "lucide-react";
import type { WorkItem } from "@/lib/dashboards/types";
import { cn } from "@/lib/utils";
import { StatusPill } from "./panel-view";
import { VehiclePhoto } from "./vehicle-photo";

/**
 * The admin's bookings, one line each: a table on wider screens, compact rows
 * on phones. Each line opens the booking's page. Rides starting soon with no
 * driver are marked in red.
 */
export function BookingTable({ items }: { items: WorkItem[] }) {
  return (
    <div className="overflow-hidden rounded-2xl bg-card ring-1 ring-foreground/5">
      {/* Phones: compact rows. */}
      <ul className="divide-y md:hidden">
        {items.map((item) => (
          <li key={item.id} className={cn("relative flex items-center gap-3 px-3.5 py-3", item.line?.urgent && "border-l-4 border-destructive bg-destructive/5 pl-2.5")}>
            <Thumb item={item} size="size-11" />
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-2 text-sm">
                <Link href={item.href ?? "#"} className="font-semibold outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-ring/60">{item.title}</Link>
                <span className="ml-auto shrink-0 text-sm font-semibold tabular-nums">{item.line?.fare}</span>
              </p>
              <p className="truncate text-xs text-muted-foreground">{item.line?.route}</p>
              <p className={cn("mt-0.5 flex items-center gap-2 text-xs", item.line?.urgent ? "font-medium text-destructive" : "text-muted-foreground")}>
                <span className="truncate">{item.line?.when}</span>
                {item.status && <span className="ml-auto shrink-0"><StatusPill label={item.status} /></span>}
              </p>
            </div>
          </li>
        ))}
      </ul>

      {/* Wider screens: a table. */}
      <table className="hidden w-full text-sm md:table">
        <thead className="border-b bg-muted/40 text-left text-xs text-muted-foreground">
          <tr>
            <th scope="col" className="py-2.5 pl-4 pr-2 font-medium"><span className="sr-only">Car</span></th>
            <th scope="col" className="px-2 py-2.5 font-medium">Booking</th>
            <th scope="col" className="px-2 py-2.5 font-medium">Pickup</th>
            <th scope="col" className="hidden px-2 py-2.5 font-medium 2xl:table-cell">Rider</th>
            <th scope="col" className="px-2 py-2.5 font-medium">Driver</th>
            <th scope="col" className="px-2 py-2.5 font-medium">Status</th>
            <th scope="col" className="py-2.5 pl-2 pr-4 text-right font-medium">Fare</th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {items.map((item) => (
            <tr key={item.id} className={cn("relative transition-colors hover:bg-muted/50", item.line?.urgent && "bg-destructive/5 shadow-[inset_4px_0_0_var(--destructive)]")}>
              <td className="py-2.5 pl-4 pr-2"><Thumb item={item} size="size-10" /></td>
              <td className="max-w-[16rem] px-2 py-2.5">
                <Link href={item.href ?? "#"} className="font-semibold outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-ring/60">{item.title}</Link>
                <p className="truncate text-xs text-muted-foreground">{item.line?.route}</p>
              </td>
              <td className={cn("px-2 py-2.5", item.line?.urgent && "font-medium text-destructive")}>{item.line?.when}</td>
              <td className="hidden max-w-[10rem] truncate px-2 py-2.5 2xl:table-cell">{item.line?.rider}</td>
              <td className={cn("max-w-[10rem] truncate px-2 py-2.5", !item.line?.driver && "text-muted-foreground")}>{item.line?.driver || "No driver yet"}</td>
              <td className="whitespace-nowrap px-2 py-2.5">{item.status && <StatusPill label={item.status} />}</td>
              <td className="whitespace-nowrap py-2.5 pl-2 pr-4 text-right font-semibold tabular-nums">{item.line?.fare}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** The booking's car (its own photo, else its class photo). */
function Thumb({ item, size }: { item: WorkItem; size: string }) {
  return (
    <span className={cn("relative block shrink-0 overflow-hidden rounded-lg bg-muted", size)}>
      {item.photo
        ? <VehiclePhoto src={item.photo.src} alt="" sizes="44px" />
        : <span className="grid h-full place-items-center"><CarFront aria-hidden className="size-4 text-muted-foreground" /></span>}
    </span>
  );
}

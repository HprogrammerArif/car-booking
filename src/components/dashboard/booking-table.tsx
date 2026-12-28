import Link from "next/link";
import { CarFront, UserPlus } from "lucide-react";
import type { RideStage, WorkItem } from "@/lib/dashboards/types";
import { cn } from "@/lib/utils";
import { StatusPill } from "./panel-view";
import { VehiclePhoto } from "./vehicle-photo";

/** A colour per stage of a ride, so the list reads at a glance. */
const STAGE: Record<RideStage, string> = {
  unpaid: "bg-amber-500/15 text-amber-800 dark:text-amber-300",
  waiting: "bg-orange-500/15 text-orange-800 dark:text-orange-300",
  upcoming: "bg-sky-500/15 text-sky-800 dark:text-sky-300",
  live: "bg-primary text-primary-foreground",
  done: "bg-emerald-500/15 text-emerald-800 dark:text-emerald-300",
  cancelled: "bg-muted text-muted-foreground",
  disputed: "bg-destructive/10 text-destructive",
};
/** Finished rides step back, so what still needs doing stands out. */
const PAST: RideStage[] = ["done", "cancelled"];

function Status({ item }: { item: WorkItem }) {
  if (!item.status) return null;
  const stage = item.line?.stage;
  if (!stage) return <StatusPill label={item.status} />;
  return (
    <span className={cn("inline-flex h-6 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-[11px] font-medium", STAGE[stage])}>
      {stage === "live" && <span aria-hidden className="size-1.5 animate-pulse rounded-full bg-current motion-reduce:animate-none" />}
      {item.status}
    </span>
  );
}

function Tags({ item }: { item: WorkItem }) {
  if (!item.line?.tags?.length) return null;
  return (
    <span className="ml-1.5 inline-flex gap-1 align-middle">
      {item.line.tags.map((t) => <span key={t} className="rounded-md bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">{t}</span>)}
    </span>
  );
}

/** "Assign driver" opens the ride at its assign form; it sits above the row's link. */
function AssignLink({ item, compact }: { item: WorkItem; compact?: boolean }) {
  if (!item.line?.assignable || !item.href) return null;
  return (
    <Link
      href={`${item.href}#assign`}
      className={cn(
        "relative z-10 inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full bg-foreground px-3 text-xs font-medium text-background outline-none transition-opacity hover:opacity-85 focus-visible:ring-2 focus-visible:ring-ring/60",
        compact && "h-7 px-2.5",
      )}
    >
      <UserPlus aria-hidden className="size-3.5" />Assign<span className="sr-only"> a driver to {item.title}</span>
    </Link>
  );
}

/**
 * The admin's bookings, one line each: a table on wider screens, compact rows
 * on phones. Each line opens the booking's page; a ride waiting for a driver
 * can be assigned straight from its row. Rides starting soon with no driver
 * are marked in red.
 */
export function BookingTable({ items }: { items: WorkItem[] }) {
  return (
    <div className="overflow-hidden rounded-2xl bg-card ring-1 ring-foreground/5">
      {/* Phones: compact rows. */}
      <ul className="divide-y md:hidden">
        {items.map((item) => {
          const past = PAST.includes(item.line?.stage as RideStage);
          return (
            <li key={item.id} className={cn("relative flex items-center gap-3 px-3.5 py-3", item.line?.urgent && "border-l-4 border-destructive bg-destructive/5 pl-2.5")}>
              <Thumb item={item} size="size-11" past={past} />
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-2 text-sm">
                  <Link href={item.href ?? "#"} className="font-semibold outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-ring/60">{item.title}</Link>
                  <Tags item={item} />
                  <span className={cn("ml-auto shrink-0 text-sm font-semibold tabular-nums", past && "text-muted-foreground")}>{item.line?.fare}</span>
                </p>
                <p className="truncate text-xs text-muted-foreground">{item.line?.route}</p>
                <p className={cn("mt-0.5 flex items-center gap-2 text-xs", item.line?.urgent ? "font-medium text-destructive" : "text-muted-foreground")}>
                  <span className="truncate">{item.line?.when}</span>
                  <span className="ml-auto flex shrink-0 items-center gap-1.5"><AssignLink item={item} compact /><Status item={item} /></span>
                </p>
              </div>
            </li>
          );
        })}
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
            <th scope="col" className="px-2 py-2.5 text-right font-medium">Fare</th>
            <th scope="col" className="py-2.5 pl-2 pr-4"><span className="sr-only">Actions</span></th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {items.map((item) => {
            const past = PAST.includes(item.line?.stage as RideStage);
            const noDriver = !item.line?.driver;
            return (
              <tr key={item.id} className={cn("relative transition-colors hover:bg-muted/50", item.line?.urgent && "bg-destructive/5 shadow-[inset_4px_0_0_var(--destructive)]")}>
                <td className="py-2.5 pl-4 pr-2"><Thumb item={item} size="size-10" past={past} /></td>
                <td className="max-w-[18rem] px-2 py-2.5">
                  <Link href={item.href ?? "#"} className="font-semibold outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-ring/60">{item.title}</Link>
                  <Tags item={item} />
                  <p className="truncate text-xs text-muted-foreground">{item.line?.route}</p>
                </td>
                <td className={cn("px-2 py-2.5", item.line?.urgent ? "font-medium text-destructive" : past && "text-muted-foreground")}>{item.line?.when}</td>
                <td className={cn("hidden max-w-[10rem] truncate px-2 py-2.5 2xl:table-cell", past && "text-muted-foreground")}>{item.line?.rider}</td>
                <td className={cn("max-w-[11rem] truncate px-2 py-2.5", (noDriver || past) && "text-muted-foreground", item.line?.stage === "waiting" && "font-medium text-orange-700 dark:text-orange-300")}>
                  {item.line?.driver || item.line?.driverNote || "No driver yet"}
                </td>
                <td className="whitespace-nowrap px-2 py-2.5"><Status item={item} /></td>
                <td className={cn("whitespace-nowrap px-2 py-2.5 text-right font-semibold tabular-nums", past && "text-muted-foreground")}>{item.line?.fare}</td>
                <td className="whitespace-nowrap py-2.5 pl-2 pr-4 text-right"><AssignLink item={item} /></td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** The booking's car (its own photo, else its class photo). */
function Thumb({ item, size, past }: { item: WorkItem; size: string; past?: boolean }) {
  return (
    <span className={cn("relative block shrink-0 overflow-hidden rounded-lg bg-muted", size, past && "opacity-60 grayscale")}>
      {item.photo
        ? <VehiclePhoto src={item.photo.src} alt="" sizes="44px" />
        : <span className="grid h-full place-items-center"><CarFront aria-hidden className="size-4 text-muted-foreground" /></span>}
    </span>
  );
}

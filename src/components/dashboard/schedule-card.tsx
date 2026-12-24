import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import type { ScheduleDay } from "@/lib/dashboards/types";
import { cn } from "@/lib/utils";

/** A fleet's next 7 days: each day's rides in time order, who drives them, and rides one driver can't make both of. */
export function ScheduleCard({ days }: { days: ScheduleDay[] }) {
  const clashes = days.reduce((n, d) => n + d.rides.filter((r) => r.clash).length, 0);
  const open = days.reduce((n, d) => n + d.rides.filter((r) => !r.driver).length, 0);
  return (
    <section className="rounded-2xl bg-card p-5 ring-1 ring-foreground/5">
      <h2 className="text-[15px] font-semibold tracking-tight">Who&apos;s driving, next 7 days</h2>
      {days.length === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">No rides in the next 7 days.</p>
      ) : (
        <>
          {(clashes > 0 || open > 0) && (
            <p className="mt-2 flex items-start gap-2 text-sm font-medium text-destructive">
              <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0" />
              {[clashes ? `${clashes} ${clashes === 1 ? "ride overlaps" : "rides overlap"} another ride by the same driver` : "", open ? `${open} without a driver yet` : ""].filter(Boolean).join("; ")}.
            </p>
          )}
          <div className="mt-4 space-y-5">
            {days.map((d) => (
              <div key={d.label}>
                <h3 className="mb-1.5 text-sm font-semibold">{d.label}</h3>
                <ul className="divide-y rounded-xl ring-1 ring-foreground/[0.06]">
                  {d.rides.map((r) => (
                    <li key={r.id}>
                      <Link
                        href={r.href}
                        className={cn(
                          "grid grid-cols-[4.5rem_1fr] items-baseline gap-x-3 gap-y-0.5 px-3.5 py-2.5 outline-none transition-colors hover:bg-muted focus-visible:bg-muted sm:grid-cols-[4.5rem_minmax(0,1fr)_minmax(0,14rem)]",
                          r.clash && "bg-destructive/5",
                        )}
                      >
                        <span className="text-sm font-semibold tabular-nums">{r.time}</span>
                        <span className="min-w-0 truncate text-sm">{r.route}</span>
                        <span className="col-start-2 min-w-0 text-xs sm:col-start-3 sm:text-right">
                          <span className={cn("font-medium", !r.driver && "text-destructive")}>{r.driver ?? "No driver yet"}</span>
                          <span className="text-muted-foreground"> · {r.car}</span>
                          {r.clash && <span className="block font-medium text-destructive">{r.clash}</span>}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  );
}

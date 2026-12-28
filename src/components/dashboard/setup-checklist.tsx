import Link from "next/link";
import { Check, ChevronRight, Clock3 } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import type { SetupChecklist as Checklist, SetupStep } from "@/lib/dashboards/types";
import { cn } from "@/lib/utils";

const STATE_LABEL: Record<SetupStep["state"], string> = { done: "Done", waiting: "Waiting", todo: "To do" };

/**
 * "Get started" for a new fleet or driver: every step in order, one bar
 * segment each. The next thing they can do is opened up with its button;
 * steps waiting on someone else say who. Gone once everything is done.
 */
export function SetupChecklist({ title, steps }: Checklist) {
  const done = steps.filter((s) => s.state === "done").length;
  const next = steps.find((s) => s.state === "todo");
  return (
    <section aria-labelledby="setup-title" className="mb-4 rounded-2xl bg-card p-4 ring-1 ring-foreground/5 md:p-5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="setup-title" className="text-[15px] font-semibold tracking-tight">{title}</h2>
        <p className="shrink-0 text-xs tabular-nums text-muted-foreground">{done} of {steps.length} done</p>
      </div>
      <div aria-hidden className="mt-3 flex gap-1">
        {steps.map((s) => (
          <span
            key={s.id}
            className={cn(
              "h-1.5 flex-1 rounded-full",
              s.state === "done" ? "bg-primary" : s.state === "waiting" ? "bg-primary/35" : "bg-muted",
            )}
          />
        ))}
      </div>
      <ol className="mt-3 divide-y divide-foreground/5">
        {steps.map((s, i) => {
          const isNext = s === next;
          const open = isNext || s.state === "waiting";
          return (
            <li key={s.id} className={cn("flex items-start gap-3 py-2.5", isNext && "-mx-2 rounded-xl bg-primary/10 px-2")}>
              <span
                aria-hidden
                className={cn(
                  "mt-px grid size-6 shrink-0 place-items-center rounded-full text-[11px] font-semibold tabular-nums",
                  s.state === "done" ? "bg-primary text-primary-foreground" : s.state === "waiting" ? "bg-primary/20 text-brand-ink" : isNext ? "bg-foreground text-background" : "ring-1 ring-foreground/15 text-muted-foreground",
                )}
              >
                {s.state === "done" ? <Check className="size-3.5" strokeWidth={3} /> : s.state === "waiting" ? <Clock3 className="size-3.5" /> : i + 1}
              </span>
              <div className="min-w-0 flex-1">
                <p className={cn("text-sm", s.state === "done" ? "text-muted-foreground" : "font-medium")}>
                  {s.label}<span className="sr-only">: {STATE_LABEL[s.state]}</span>
                </p>
                {open && s.detail && <p className="mt-0.5 text-[13px] text-muted-foreground">{s.detail}</p>}
                {isNext && s.href && (
                  <Link href={s.href} className={cn(buttonVariants({ size: "sm" }), "mt-2.5 h-9 rounded-full px-4")}>{s.cta}</Link>
                )}
              </div>
              {!isNext && s.state !== "done" && s.href && (
                <Link href={s.href} className="inline-flex min-h-9 shrink-0 items-center gap-0.5 rounded-full px-2 text-[13px] font-medium text-muted-foreground hover:text-foreground">
                  {s.cta}<ChevronRight aria-hidden className="size-3.5" />
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

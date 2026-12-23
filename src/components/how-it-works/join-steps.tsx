import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Clock, MapPin, Navigation } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Reveal } from "@/components/landing/reveal";
import { DRIVER_JOBS, FLEET_ROWS } from "@/lib/mock/content";
import { cn } from "@/lib/utils";
import { SectionHead } from "./section-head";

type Step = { title: string; text: string };

/** A numbered "how to join" list next to a product mock; `flip` puts the mock on the left. */
export function JoinSteps({ id, eyebrow, lines, intro, steps, cta, visual, flip, muted }: {
  id: string;
  eyebrow: string;
  lines: [string, string];
  intro: string;
  steps: Step[];
  cta: { href: string; label: string; note: string };
  visual: React.ReactNode;
  flip?: boolean;
  muted?: boolean;
}) {
  return (
    <section id={id} className={cn("scroll-mt-32 overflow-x-clip py-14 sm:py-16 md:py-24 lg:py-32", muted && "bg-muted/40")}>
      <div className="mx-auto max-w-site px-4">
        <SectionHead eyebrow={eyebrow} lines={lines} intro={intro} />
        <div className="grid gap-10 lg:grid-cols-2 lg:items-center lg:gap-16">
          <div className={cn("min-w-0", flip && "lg:order-2")}>
            <ol className="space-y-0">
              {steps.map((s, i) => (
                <Reveal key={s.title} delay={i * 0.06}>
                  <li className={cn("relative flex gap-5", i < steps.length - 1 && "pb-7 sm:pb-9")}>
                    {i < steps.length - 1 && <span aria-hidden className="absolute top-11 bottom-1 left-[19px] w-px bg-border" />}
                    <span className="grid size-10 shrink-0 place-items-center rounded-full border bg-background font-mono text-sm font-semibold">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <div className="pt-2">
                      <h3 className="font-semibold tracking-tight md:text-lg">{s.title}</h3>
                      <p className="mt-1.5 max-w-md text-sm leading-relaxed text-muted-foreground">{s.text}</p>
                    </div>
                  </li>
                </Reveal>
              ))}
            </ol>
            <div className="mt-10 flex flex-wrap items-center gap-x-5 gap-y-3 pl-[60px]">
              <Link href={cta.href} className={buttonVariants({ size: "lg", className: "rounded-full px-6" })}>
                {cta.label}<ArrowRight className="size-4" />
              </Link>
              <span className="text-sm text-muted-foreground">{cta.note}</span>
            </div>
          </div>
          <Reveal delay={0.1} className={cn("min-w-0", flip && "lg:order-1")}>{visual}</Reveal>
        </div>
      </div>
    </section>
  );
}

/** What a driver sees: an open job and their earnings so far. */
export function DriverJobMock() {
  const job = DRIVER_JOBS[0];
  return (
    <div className="relative">
      <div aria-hidden className="absolute -inset-6 -z-10 rounded-[3rem] bg-primary/10 blur-3xl" />
      <div className="dark rounded-[2rem] border bg-background p-3 text-foreground shadow-2xl shadow-black/20">
        <div className="overflow-hidden rounded-[1.5rem] border bg-card">
          <div className="flex items-center gap-3 border-b px-4 py-4 sm:px-5">
            <span className="block shrink-0 rounded-full bg-primary p-[2px]">
              <span className="block rounded-full bg-card p-[2px]">
                <Image src="/drivers/jordan.jpg" alt="" width={40} height={40} className="block size-10 rounded-full object-cover" />
              </span>
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold"><span className="hidden sm:inline">Good evening, </span>Jordan</p>
              <p className="truncate text-xs text-muted-foreground"><span className="hidden sm:inline">Verified · Black Chevrolet Tahoe</span><span className="sm:hidden">Black Tahoe</span></p>
            </div>
            <span className="ml-auto inline-flex shrink-0 items-center gap-1.5 rounded-full border border-primary/40 bg-primary/10 px-2.5 py-1 font-mono text-[11px] text-primary">
              <span className="size-1.5 rounded-full bg-primary" />Online
            </span>
          </div>

          <div className="p-5">
            <p className="eyebrow">New job</p>
            <div className="mt-3 rounded-2xl border p-4">
              <div className="relative grid gap-3 pl-6 text-sm">
                <span aria-hidden className="absolute top-1.5 left-[3px] size-2.5 rounded-full border-2 border-foreground" />
                <span aria-hidden className="absolute top-[18px] bottom-[18px] left-[7.5px] border-l border-dashed border-foreground/30" />
                <span aria-hidden className="absolute bottom-1.5 left-[3px] size-2.5 rounded-[3px] bg-foreground" />
                <p className="font-medium">{job.from}</p>
                <p className="font-medium">{job.to}</p>
              </div>
              <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1"><Navigation className="size-3" />{job.mi} mi</span>
                <span className="inline-flex items-center gap-1"><Clock className="size-3" />{job.mins} min</span>
                <span className="inline-flex items-center gap-1"><MapPin className="size-3" />{job.type}</span>
              </div>
              <div className="mt-4 flex items-center justify-between border-t pt-4">
                <div>
                  <p className="text-xs text-muted-foreground">Your pay</p>
                  <p className="font-mono text-xl font-semibold">${job.pay.toFixed(2)}</p>
                </div>
                <span className="inline-flex h-10 items-center rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground">Accept job</span>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2 text-center">
              {[["Today", "$186.40"], ["Tips", "$32.00"], ["Rides", "5"]].map(([k, v]) => (
                <div key={k} className="rounded-xl bg-muted/60 px-2 py-3">
                  <p className="font-mono text-sm font-semibold">{v}</p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">{k}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

const STATUS_TONE: Record<string, string> = {
  "On trip": "bg-primary/15 text-brand-ink",
  Available: "bg-sky-500/10 text-sky-700 dark:text-sky-300",
  Unassigned: "bg-muted text-muted-foreground",
};

/** What a fleet owner sees: vehicles, who drives them, and papers to renew. */
export function FleetTableMock() {
  return (
    <div className="relative">
      <div aria-hidden className="absolute -inset-6 -z-10 rounded-[3rem] bg-primary/10 blur-3xl" />
      <div className="overflow-hidden rounded-[1.75rem] border bg-background shadow-[0_30px_80px_-30px_rgba(0,0,0,0.25)]">
        <div className="flex items-center justify-between border-b px-5 py-4">
          <div>
            <p className="text-sm font-semibold">Metro Limo Co.</p>
            <p className="text-xs text-muted-foreground">Fleet dashboard</p>
          </div>
          <span className="rounded-full bg-primary/15 px-2.5 py-1 text-[11px] font-medium text-brand-ink">Approved</span>
        </div>
        <div className="grid grid-cols-3 divide-x border-b text-center">
          {[["18", "Vehicles"], ["14", "Drivers"], ["$4,820", "This week"]].map(([k, v]) => (
            <div key={v} className="px-3 py-4">
              <p className="font-mono text-lg font-semibold">{k}</p>
              <p className="text-[11px] text-muted-foreground">{v}</p>
            </div>
          ))}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-[11px] uppercase tracking-wider text-muted-foreground">
                <th className="px-5 py-3 font-medium">Vehicle</th>
                <th className="hidden px-3 py-3 font-medium sm:table-cell">Class</th>
                <th className="px-3 py-3 font-medium">Driver</th>
                <th className="px-5 py-3 text-right font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {FLEET_ROWS.map((r) => (
                <tr key={r.vehicle} className="border-t">
                  <td className="px-5 py-3.5 font-medium"><span className="block">{r.vehicle.split(" · ")[0]}</span><span className="block font-mono text-xs font-normal text-muted-foreground">{r.vehicle.split(" · ")[1]}</span></td>
                  <td className="hidden px-3 py-3.5 text-muted-foreground sm:table-cell">{r.category}</td>
                  <td className="whitespace-nowrap px-3 py-3.5">{r.driver}</td>
                  <td className="px-5 py-3.5 text-right">
                    <span className={cn("inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium", STATUS_TONE[r.status])}>{r.status}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex items-center gap-3 border-t bg-amber-500/[0.07] px-5 py-3.5 text-sm">
          <span className="size-2 shrink-0 rounded-full bg-amber-500" />
          <span className="text-muted-foreground"><span className="font-medium text-foreground">Camry · 7LPQ903</span> insurance renews in 12 days</span>
        </div>
      </div>
    </div>
  );
}

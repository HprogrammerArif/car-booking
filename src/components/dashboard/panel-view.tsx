"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { animate, motion, useReducedMotion } from "motion/react";
import { ArrowLeftRight, ChevronRight, Clock, Download, Loader2, MessageSquare, Navigation, Phone, Plus, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { EASE } from "@/components/landing/reveal";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { loadRevenue, runOp } from "@/lib/dashboards/actions";
import { REVENUE_RANGES, type RevenueRange } from "@/lib/dashboards/revenue";
import type { DashboardChart, DashboardRow, DashboardStat, PanelData, RowAction, RowButton } from "@/lib/dashboards/types";
import { cn } from "@/lib/utils";
import { PanelForms } from "./panel-forms";
import { Notice } from "./workspace-view";
import { SectionView } from "./section-list";
import { SpotlightCard } from "./spotlight-card";
import { VehiclePhoto } from "./vehicle-photo";

const POSITIVE = new Set([
  "Confirmed", "Paid", "Approved", "Active", "Available", "Assigned", "Accepted", "New", "Completed",
  "Driver assigned", "Driver on the way", "Driver arrived", "Ride in progress",
]);
const NEGATIVE = new Set(["Disputed", "Rejected", "Suspended", "Cancelled", "Revoked", "Expired", "Papers expired", "Missing"]);

export function StatusPill({ label }: { label: string }) {
  return (
    <span className={cn(
      "inline-flex h-6 shrink-0 items-center rounded-full px-2.5 text-[11px] font-medium",
      POSITIVE.has(label) ? "bg-primary/20 text-brand-ink" : NEGATIVE.has(label) ? "bg-destructive/10 text-destructive" : "bg-muted text-muted-foreground",
    )}>
      {label}
    </span>
  );
}

function CountUp({ value }: { value: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const reduce = useReducedMotion();

  useEffect(() => {
    const match = value.match(/^([^\d]*)([\d,]*\.?\d+)(.*)$/);
    const el = ref.current;
    if (!match || !el || reduce) return;
    const [, prefix, raw, suffix] = match;
    const target = Number(raw.replace(/,/g, ""));
    const decimals = raw.split(".")[1]?.length ?? 0;
    const controls = animate(0, target, {
      duration: 1,
      ease: EASE,
      onUpdate: (v) => { el.textContent = `${prefix}${v.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}${suffix}`; },
      onComplete: () => { el.textContent = value; },
    });
    return () => { controls.stop(); el.textContent = value; };
  }, [value, reduce]);

  return <span ref={ref} className="tabular-nums">{value}</span>;
}

function BarChart({ chart: initial, onStat }: { chart: DashboardChart; onStat?: (stat: DashboardStat) => void }) {
  const [chart, setChart] = useState(initial);
  const [hover, setHover] = useState<number | null>(null);
  const [loading, setLoading] = useState<RevenueRange | null>(null);
  const [, start] = useTransition();
  // A refreshed page brings new figures for the range it was loaded with.
  const [seen, setSeen] = useState(initial);
  if (seen !== initial) { setSeen(initial); setChart(initial); }

  function pick(range: RevenueRange) {
    if (range === chart.range || loading) return;
    setLoading(range);
    start(async () => {
      const res = await loadRevenue(range, chart.source);
      setLoading(null);
      if (!res.ok || !res.data) return void toast.error(res.ok ? "Couldn't load the figures" : res.error);
      setHover(null);
      setChart(res.data.chart);
      onStat?.(res.data.stat);
    });
  }

  const top = Math.max(1, ...chart.bars.map((b) => b.value));
  const format = (n: number) => `${chart.prefix ?? ""}${n.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
  const shown = chart.bars[hover ?? chart.bars.length - 1];
  const many = chart.bars.length > 12;

  return (
    <section className="rounded-2xl bg-card p-5 ring-1 ring-foreground/5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-[15px] font-semibold tracking-tight">{chart.title}</h2>
          <p className="text-xs text-muted-foreground">{chart.caption}</p>
          {chart.range && (
            <div role="group" aria-label="Show fares for" className="mt-3 inline-flex rounded-full bg-muted p-0.5">
              {REVENUE_RANGES.map((r) => (
                <button
                  key={r.id} type="button" aria-pressed={chart.range === r.id} onClick={() => pick(r.id)}
                  className={cn(
                    "inline-flex h-7 items-center gap-1 rounded-full px-3 text-xs font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring/50",
                    chart.range === r.id ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {loading === r.id && <Loader2 aria-hidden className="size-3 animate-spin" />}{r.label}
                </button>
              ))}
            </div>
          )}
        </div>
        {shown && (
          <p className="text-right" aria-live="polite">
            <span className="block text-xl font-semibold tabular-nums tracking-tight">{format(shown.value)}</span>
            <span className="text-xs text-muted-foreground">{shown.label}{shown.note ? ` · ${shown.note}` : ""}</span>
          </p>
        )}
      </div>
      <div aria-hidden className={cn("mt-4 flex h-44 items-end border-b transition-opacity", many ? "gap-0.5 sm:gap-1" : "gap-2 sm:gap-3", loading && "opacity-50")} onMouseLeave={() => setHover(null)}>
        {chart.bars.map((b, i) => (
          <div key={`${chart.range ?? ""}${i}`} onMouseEnter={() => setHover(i)} className="flex h-full min-w-0 flex-1 items-end justify-center">
            <motion.span
              className={cn("block w-full max-w-10 origin-bottom rounded-t transition-colors duration-200", hover === i ? "bg-primary" : hover === null && i === chart.bars.length - 1 ? "bg-primary" : "bg-foreground/85")}
              style={{ height: b.value > 0 ? `max(2px, ${(b.value / top) * 100}%)` : 0 }}
              initial={{ scaleY: 0 }}
              animate={{ scaleY: 1 }}
              transition={{ duration: 0.7, delay: 0.1 + i * (many ? 0.015 : 0.05), ease: EASE }}
            />
          </div>
        ))}
      </div>
      <div aria-hidden className={cn("mt-2 flex", many ? "gap-0.5 sm:gap-1" : "gap-2 sm:gap-3")}>
        {chart.bars.map((b, i) => <span key={i} className="min-w-0 flex-1 overflow-visible whitespace-nowrap text-center font-mono text-[10px] text-muted-foreground">{b.tick ?? b.label}</span>)}
      </div>
      <table className="sr-only">
        <caption>{chart.title}, {chart.caption}</caption>
        <tbody>{chart.bars.map((b, i) => <tr key={i}><th scope="row">{b.label}</th><td>{format(b.value)}{b.note ? `, ${b.note}` : ""}</td></tr>)}</tbody>
      </table>
    </section>
  );
}

/** A row's buttons. `onDone` runs after one succeeds (e.g. to close the details panel). */
export function Actions({ actions, onDone }: { actions: RowAction[]; onDone?: () => void }) {
  const router = useRouter();
  const [asking, setAsking] = useState<RowAction | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [, start] = useTransition();

  function go(action: RowAction, input?: string) {
    setBusy(action.label);
    start(async () => {
      const res = await runOp(action.op, input);
      setBusy(null);
      if (!res.ok) return void toast.error(res.error);
      setAsking(null);
      setNote("");
      toast.success("Done");
      onDone?.();
      router.refresh();
    });
  }

  if (asking && !asking.ask) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm">{asking.confirm}</span>
        <Button type="button" size="sm" variant={asking.tone === "danger" ? "destructive" : "default"} disabled={!!busy} onClick={() => go(asking)}>
          {busy && <Loader2 aria-hidden className="size-3.5 animate-spin" />}{asking.label}
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={() => setAsking(null)}>Cancel</Button>
      </div>
    );
  }

  if (asking) {
    return (
      <form
        className="flex w-full flex-wrap items-center gap-2 sm:w-auto"
        onSubmit={(e) => { e.preventDefault(); go(asking, note); }}
      >
        <Input autoFocus aria-label={asking.ask} placeholder={asking.ask} value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} className="h-8 min-w-48 flex-1 text-sm" />
        <Button type="submit" size="sm" variant={asking.tone === "danger" ? "destructive" : "default"} disabled={!!busy || note.trim().length < 2}>
          {busy && <Loader2 aria-hidden className="size-3.5 animate-spin" />}{asking.label}
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={() => { setAsking(null); setNote(""); }}>Cancel</Button>
      </form>
    );
  }

  const waiting = actions.find((a) => a.disabled)?.disabled;
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {actions.map((a) => (
        <Button
          key={a.label} type="button" size="sm" disabled={!!busy || !!a.disabled} title={a.disabled}
          variant={a.tone === "primary" ? "default" : a.tone === "danger" ? "outline" : "secondary"}
          className={cn(a.tone === "danger" && "text-destructive hover:text-destructive")}
          onClick={() => (a.ask || a.confirm ? setAsking(a) : go(a))}
        >
          {busy === a.label && <Loader2 aria-hidden className="size-3.5 animate-spin" />}{a.label}
        </Button>
      ))}
      {waiting && (
        <span className="flex items-center gap-1 text-xs text-muted-foreground">
          <Clock aria-hidden className="size-3.5" /> {waiting}
        </span>
      )}
    </div>
  );
}

const BUTTON_ICON = { navigate: Navigation, phone: Phone, message: MessageSquare, repeat: RotateCcw, return: ArrowLeftRight, download: Download } as const;

/** Directions and calling or texting the rider: web links open a new tab, phone links the phone's app. */
export function RowButtons({ buttons }: { buttons: RowButton[] }) {
  return (
    <div className="mt-2.5 flex flex-wrap gap-2">
      {buttons.map((b) => {
        const Icon = BUTTON_ICON[b.icon];
        // Other sites and files open in a new tab; phone links and our own pages don't.
        const web = b.href.startsWith("http") || b.icon === "download";
        return (
          <a key={b.href} href={b.href} target={web ? "_blank" : undefined} rel={web ? "noreferrer" : undefined} className={cn(buttonVariants({ variant: "outline", size: "sm" }), "rounded-full")}>
            <Icon aria-hidden className="size-3.5" />{b.label}
          </a>
        );
      })}
    </div>
  );
}

export function Row({ row, index, onOpen }: { row: DashboardRow; index: number; onOpen: () => void }) {
  const body = (
    <>
      {row.image && (
        <span className={cn("relative size-12 shrink-0 overflow-hidden bg-muted", row.imageShape === "round" ? "rounded-full" : "rounded-lg")}>
          <VehiclePhoto src={row.image} alt="" sizes="48px" />
        </span>
      )}
      <div className="min-w-[12rem] flex-1">
        <p className="truncate text-sm font-medium">{row.title}</p>
        <p className="text-xs text-muted-foreground [overflow-wrap:anywhere]">{row.meta}</p>
        {row.links && row.links.length > 0 && (
          <p className="mt-1 flex flex-wrap gap-x-3 text-xs">
            {row.links.map((l) => (
              <a key={l.href} href={l.href} target="_blank" rel="noreferrer" className="relative z-10 font-medium text-brand-ink hover:underline">{l.label}</a>
            ))}
          </p>
        )}
      </div>
      <div className="ml-auto flex shrink-0 items-center gap-3">
        {row.value && <span className="text-sm font-semibold tabular-nums">{row.value}</span>}
        {row.status && <StatusPill label={row.status} />}
        {(row.href || row.details) && <ChevronRight aria-hidden className="size-4 text-muted-foreground" />}
      </div>
    </>
  );
  return (
    <motion.li
      initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.4, delay: 0.12 + Math.min(index, 8) * 0.05, ease: EASE }}
      className="py-3.5"
    >
      {row.href
        ? <Link href={row.href} className="-mx-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-lg px-2 py-1 outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring/50">{body}</Link>
        : row.details
          ? (
            // A div, not a button: the row can hold links (documents, photos), which a button can't contain.
            <div
              role="button" tabIndex={0} aria-haspopup="dialog" aria-label={`${row.title}: view details`}
              onClick={(e) => { if (!(e.target as HTMLElement).closest("a")) onOpen(); }}
              onKeyDown={(e) => { if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); onOpen(); } }}
              className="-mx-2 flex cursor-pointer flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-lg px-2 py-1 outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring/50"
            >
              {body}
            </div>
          )
          : <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">{body}</div>}
      {row.buttons && row.buttons.length > 0 && <RowButtons buttons={row.buttons} />}
      {row.actions && row.actions.length > 0 && <div className="mt-2.5"><Actions actions={row.actions} /></div>}
    </motion.li>
  );
}

export function PanelView({ panel }: { panel: PanelData }) {
  // Figures a chart replaced for its chosen range, by stat id. A refreshed page starts over.
  const [replaced, setReplaced] = useState<{ from: PanelData; stats: Record<string, DashboardStat> }>({ from: panel, stats: {} });
  const stats = panel.stats.map((s) => (replaced.from === panel && s.id && replaced.stats[s.id]) || s);
  return (
    <div className="min-h-0 flex-1 overflow-y-auto p-4 md:p-6">
      <div className="mx-auto max-w-6xl space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">{panel.title}</h1>
            <p className="mt-1 text-sm text-muted-foreground">{panel.text}</p>
          </div>
          {panel.action && (
            <Link href={panel.action.href} className={cn(buttonVariants(), "shrink-0 rounded-full px-5")}>
              <Plus aria-hidden className="size-4" />{panel.action.label}
            </Link>
          )}
        </div>

        {panel.notice && <Notice text={panel.notice} />}

        {panel.spotlight && <SpotlightCard spot={panel.spotlight} />}

        {stats.length > 0 && <dl className="grid grid-cols-3 gap-2 sm:gap-3">
          {stats.map((s, i) => (
            <motion.div
              key={s.id ?? s.v}
              initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: i * 0.06, ease: EASE }}
              className="flex min-w-0 flex-col-reverse justify-end rounded-2xl bg-card p-3 ring-1 ring-foreground/5 sm:p-5"
            >
              <dt className="mt-1 text-[11px] leading-snug text-muted-foreground sm:text-xs">{s.v}</dt>
              <dd className="truncate text-base font-semibold tracking-tight min-[400px]:text-lg sm:text-2xl md:text-3xl"><CountUp value={s.k} /></dd>
            </motion.div>
          ))}
        </dl>}

        {panel.forms && <PanelForms forms={panel.forms} />}

        {panel.chart && <BarChart chart={panel.chart} onStat={(st) => st.id && setReplaced({ from: panel, stats: { [st.id]: st } })} />}

        {panel.tabs && panel.sections.length > 1 ? (
          <Tabs defaultValue={panel.sections[0].title} className="gap-3">
            <TabsList className="h-10 rounded-full p-1">
              {panel.sections.map((s) => <TabsTrigger key={s.title} value={s.title} className="rounded-full px-4">{s.tab ?? s.title}</TabsTrigger>)}
            </TabsList>
            {panel.sections.map((s) => <TabsContent key={s.title} value={s.title}><SectionView section={s} /></TabsContent>)}
          </Tabs>
        ) : (
          <div className={cn("grid gap-5", panel.sections.length > 1 && "lg:grid-cols-2")}>
            {panel.sections.map((section) => <SectionView key={section.title} section={section} />)}
          </div>
        )}
      </div>
    </div>
  );
}

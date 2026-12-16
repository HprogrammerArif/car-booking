"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { ArrowRight, Loader2, Search, SearchX, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { loadRows } from "@/lib/dashboards/lists";
import type { DashboardRow, DashboardSection } from "@/lib/dashboards/types";
import { cn } from "@/lib/utils";
import { Row } from "./panel-view";
import { DetailsSheet } from "./work-details";

/** Rows shown at first and added by each "Show more". */
const STEP = 10;

const selectClass = "h-9 min-w-0 rounded-lg border border-input bg-background px-2.5 text-sm shadow-xs outline-none hover:border-foreground/30 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

/** The last 12 months, newest first, as "YYYY-MM" with a label like "Dec 2026". */
function lastMonths() {
  const now = new Date();
  return Array.from({ length: 12 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    return { value: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`, label: d.toLocaleDateString("en-US", { month: "short", year: "numeric" }) };
  });
}

/** A month ("YYYY-MM") as from/to instants in the viewer's own time zone. */
function monthRange(month: string) {
  const [y, m] = month.split("-").map(Number);
  return { from: new Date(y, m - 1, 1).toISOString(), to: new Date(y, m, 1).toISOString() };
}

type Query = { q: string; month: string; filters: Record<string, string> };
const EMPTY: Query = { q: "", month: "", filters: {} };
const isEmpty = (q: Query) => !q.q.trim() && !q.month && Object.values(q.filters).every((v) => !v);

/**
 * One section of a dashboard panel: 10 rows at a time with "Show more", and,
 * when the section has a `list`, a search box, filters and a month picker that
 * ask the server, so they cover all of the history and not just what's loaded.
 */
export function SectionView({ section }: { section: DashboardSection }) {
  const { list } = section;
  const [rows, setRows] = useState<DashboardRow[]>(section.rows);
  const [cursor, setCursor] = useState<string | null>(list?.nextCursor ?? null);
  const [shown, setShown] = useState(STEP);
  // A link can open the list already filtered, e.g. ?driverId=… from a fleet's Drivers.
  const params = useSearchParams();
  const [linked] = useState<Query>(() => {
    const filters: Record<string, string> = {};
    for (const f of list?.filters ?? []) {
      const v = params.get(f.key);
      if (v && f.options.some((o) => o.value === v)) filters[f.key] = v;
    }
    return { ...EMPTY, filters };
  });
  const [query, setQuery] = useState<Query>(linked);
  const [openId, setOpenId] = useState<string | null>(null);
  // Pending while a request is out; an answer that arrives late is dropped below.
  const [loading, start] = useTransition();
  const months = useMemo(() => lastMonths(), []);
  // The latest request wins; older answers are dropped.
  const ticket = useRef(0);

  function fetchRows(q: Query, after: string | null, append: boolean) {
    if (!list) return;
    const mine = ++ticket.current;
    start(async () => {
      const res = await loadRows(list.source, {
        ...list.fixed,
        ...Object.fromEntries(Object.entries(q.filters).filter(([, v]) => v)),
        ...(q.q.trim() ? { q: q.q.trim() } : {}),
        ...(q.month ? monthRange(q.month) : {}),
        ...(after ? { cursor: after } : {}),
      });
      if (mine !== ticket.current) return;
      if (!res.ok || !res.data) return void toast.error(res.ok ? "Couldn't load the list" : res.error);
      const fresh = res.data.rows;
      setRows((old) => (append ? [...old, ...fresh.filter((r) => !old.some((o) => o.id === r.id))] : fresh));
      setCursor(res.data.nextCursor);
      if (append) setShown((n) => n + STEP); else setShown(STEP);
    });
  }

  // A refreshed page (e.g. after a button in a row) brings new rows: start over,
  // or ask again with the same search when one is in use.
  const [seen, setSeen] = useState(section);
  if (seen !== section) {
    setSeen(section);
    if (isEmpty(query)) {
      setRows(section.rows);
      setCursor(section.list?.nextCursor ?? null);
      setShown(STEP);
    }
  }
  const refetchOnRefresh = useRef(false);
  useEffect(() => {
    if (!refetchOnRefresh.current) { refetchOnRefresh.current = true; return; }
    if (!isEmpty(query)) fetchRows(query, null, false);
    // Only when the server sends a new section.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [section]);

  useEffect(() => {
    if (!isEmpty(linked)) fetchRows(linked, null, false);
    // Once, for a list opened from a link.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Typing waits a moment before asking; choosing a filter or month asks at once.
  const typed = useRef(false);
  useEffect(() => {
    if (!typed.current) return;
    const t = setTimeout(() => fetchRows(query, null, false), 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query.q]);

  function change(next: Query, now: boolean) {
    setQuery(next);
    if (isEmpty(next)) {
      // Back to what the page loaded with.
      ticket.current++;
      setRows(section.rows);
      setCursor(section.list?.nextCursor ?? null);
      setShown(STEP);
      typed.current = false;
      return;
    }
    if (now) fetchRows(next, null, false);
    else typed.current = true;
  }

  function more() {
    if (shown < rows.length) return setShown((n) => n + STEP);
    if (cursor) fetchRows(query, cursor, true);
  }

  const visible = rows.slice(0, shown);
  const canMore = shown < rows.length || !!cursor;
  const filtered = !isEmpty(query);
  const tools = list && (list.search || list.filters?.length || list.months);
  const open = openId === null ? undefined : rows.find((r) => r.id === openId);

  return (
    <section className="min-w-0 rounded-2xl bg-card px-5 pb-2 pt-5 ring-1 ring-foreground/5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-[15px] font-semibold tracking-tight">{section.title}</h2>
        {loading && <Loader2 aria-label="Loading" className="size-4 animate-spin text-muted-foreground" />}
      </div>

      {tools && (
        <div className="mt-3 flex flex-wrap gap-2" role="search" aria-label={`Search ${section.title}`}>
          {list.search && (
            <div className="relative min-w-48 flex-1">
              <Search aria-hidden className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search" value={query.q} placeholder={list.search} aria-label={list.search} maxLength={80}
                onChange={(e) => change({ ...query, q: e.target.value }, false)}
                className="h-9 pl-8 text-sm"
              />
            </div>
          )}
          {list.filters?.map((f) => (
            <select
              key={f.key} aria-label={f.label} className={selectClass}
              value={query.filters[f.key] ?? ""}
              onChange={(e) => change({ ...query, filters: { ...query.filters, [f.key]: e.target.value } }, true)}
            >
              {f.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          ))}
          {list.months && (
            <select aria-label="Month" className={selectClass} value={query.month} onChange={(e) => change({ ...query, month: e.target.value }, true)}>
              <option value="">All time</option>
              {months.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
            </select>
          )}
          {filtered && (
            <Button type="button" variant="ghost" size="sm" className="h-9" onClick={() => change(EMPTY, true)}>
              <X aria-hidden className="size-3.5" /> Clear
            </Button>
          )}
        </div>
      )}

      {visible.length > 0 ? (
        <ul className={cn("mt-2 divide-y transition-opacity", loading && "opacity-60")}>
          {visible.map((row, i) => <Row key={row.id} row={row} index={i % STEP} onOpen={() => setOpenId(row.id)} />)}
        </ul>
      ) : filtered ? (
        <p className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
          <SearchX aria-hidden className="size-4" /> {loading ? "Searching…" : "Nothing matches. Try another search or clear the filters."}
        </p>
      ) : (
        <p className="py-6 text-sm text-muted-foreground">{section.empty ?? "Nothing here yet."}</p>
      )}

      {(canMore || rows.length > STEP || section.more) && visible.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t py-3 text-xs text-muted-foreground">
          <span aria-live="polite">Showing {visible.length} of {rows.length}{cursor ? "+" : ""}</span>
          <span className="flex items-center gap-2">
            {section.more && (
              <Link href={section.more.href} className="inline-flex items-center gap-1 font-medium text-brand-ink hover:underline">
                {section.more.label} <ArrowRight aria-hidden className="size-3.5" />
              </Link>
            )}
            {canMore && (
              <Button type="button" variant="outline" size="sm" disabled={loading} onClick={more}>
                {loading && <Loader2 aria-hidden className="size-3.5 animate-spin" />}Show more
              </Button>
            )}
          </span>
        </div>
      )}

      <DetailsSheet details={open?.details} actions={open?.actions} onClose={() => setOpenId(null)} />
    </section>
  );
}

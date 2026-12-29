"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { Check, ChevronDown, Download, Loader2, Search, SearchX, SlidersHorizontal, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  ACTION_TABS, AIRPORT_CODES, DATES, defaultSort, EMPTY_QUERY, FILTER_KEYS, filterCount, fromParams, listQuery, countsQuery, PAYMENTS, SORTS, STATUSES, TABS, TIMINGS, toParams, TRIP_TYPES,
  type AdminBookingsData, type BookingCounts, type BookingQuery, type DateId, type FilterKey, type Option, type SortId, type TabId,
} from "@/lib/dashboards/admin-bookings";
import { loadAdminBookingCounts, loadAdminBookings } from "@/lib/dashboards/lists";
import type { WorkItem, WorkspaceData } from "@/lib/dashboards/types";
import { cn } from "@/lib/utils";
import { BookingTable } from "./booking-table";

const FIELD = "h-9 rounded-full border border-input bg-background px-3 text-sm shadow-xs outline-none focus-visible:ring-3 focus-visible:ring-ring/50";

/** Words for each filter's chip and its menu. */
function useFilterMenus(data: AdminBookingsData) {
  return useMemo<Record<FilterKey, { label: string; options: readonly Option[] }>>(() => ({
    status: { label: "Exact status", options: STATUSES },
    payment: { label: "Payment", options: PAYMENTS },
    tripType: { label: "Trip type", options: TRIP_TYPES },
    timing: { label: "Booked as", options: TIMINGS },
    categoryId: { label: "Vehicle class", options: data.classes },
    airport: { label: "Airport pickup", options: AIRPORT_CODES },
    providerId: { label: "Fleet", options: data.fleets },
    driverId: { label: "Driver", options: data.drivers },
  }), [data.classes, data.fleets, data.drivers]);
}

/** What a tab with nothing in it says. */
const EMPTY: Record<TabId, string> = {
  "needs-driver": "Every ride has a driver.",
  overdue: "Every ride that was due has started.",
  today: "No pickups today.",
  upcoming: "No rides coming up.",
  live: "No ride is under way right now.",
  done: "No completed rides yet.",
  cancelled: "No cancelled or refunded rides.",
  all: "No bookings yet.",
};

/**
 * The admin's Bookings: tabs by where a ride is in its life (with counts),
 * search, pickup dates, filters for the trip, payment, airport, fleet and
 * driver, a sort and a CSV export. The whole view lives in the link, so it can
 * be bookmarked or shared.
 */
export function AdminBookings({ data, todo }: { data: AdminBookingsData; todo?: WorkspaceData["todo"] }) {
  const pathname = usePathname();
  const menus = useFilterMenus(data);
  const params = useSearchParams();
  // The link decides the first view; with none, the server's first page is it.
  const [query, setQuery] = useState<BookingQuery>(() => fromParams(new URLSearchParams(params.toString())));
  const startsAtDefault = JSON.stringify(listQuery(query, new Date(0))) === JSON.stringify(listQuery(EMPTY_QUERY, new Date(0)));
  const [list, setList] = useState<{ items: WorkItem[]; cursor: string | null }>(startsAtDefault ? { items: data.items, cursor: data.nextCursor } : { items: [], cursor: null });
  // A shared link with filters: nothing to show until its rides arrive.
  const [booting, setBooting] = useState(!startsAtDefault);
  const [counts, setCounts] = useState<BookingCounts | null>(data.counts);
  const [loading, startLoading] = useTransition();
  const [paging, startPaging] = useTransition();
  const ticket = useRef(0);
  const tabs = useRef<HTMLDivElement>(null);
  const sort: SortId = query.sort || defaultSort(query.tab);

  // Keep the link in step, so the view can be shared and survives a reload.
  useEffect(() => {
    const next = `${pathname}?${toParams(query)}`;
    if (next !== `${window.location.pathname}${window.location.search}`) window.history.replaceState(window.history.state, "", next);
  }, [query, pathname]);

  // On a phone the tabs scroll sideways: keep the chosen one in sight.
  useEffect(() => {
    tabs.current?.querySelector<HTMLElement>('[aria-selected="true"]')?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [query.tab]);

  // The list follows the query; typing waits a moment.
  const listKey = JSON.stringify(listQuery(query, new Date(0)));
  const first = useRef(true);
  useEffect(() => {
    const isDefault = listKey === JSON.stringify(listQuery(EMPTY_QUERY, new Date(0)));
    if (first.current) {
      first.current = false;
      if (isDefault) return;
    }
    const mine = ++ticket.current;
    const t = setTimeout(() => startLoading(async () => {
      const res = await loadAdminBookings(listQuery(query));
      if (mine !== ticket.current) return;
      setBooting(false);
      if (!res.ok || !res.data) return void toast.error(res.ok ? "Couldn't load bookings" : res.error);
      setList({ items: res.data.items, cursor: res.data.nextCursor });
    }), query.q ? 350 : 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- listKey stands for the query
  }, [listKey]);

  // Tab counts follow the filters (not the tab or sort). Also fills in "Today", which needs the viewer's clock.
  const countsKey = JSON.stringify(countsQuery(query, new Date(0)));
  useEffect(() => {
    let live = true;
    const t = setTimeout(async () => {
      const res = await loadAdminBookingCounts(countsQuery(query));
      if (live && res.ok && res.data) setCounts(res.data);
    }, query.q ? 400 : 0);
    return () => { live = false; clearTimeout(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- countsKey stands for the filters
  }, [countsKey]);

  const change = (patch: Partial<BookingQuery>) => setQuery((q) => ({ ...q, ...patch }));
  const pickTab = (tab: TabId) => change({ tab, sort: "", urgent: tab === "needs-driver" ? query.urgent : false, ...(tab === "today" ? { date: "" as DateId } : {}) });
  const pickDate = (date: DateId) => change({ date, ...(query.tab === "today" ? { tab: "all" as TabId } : {}) });
  const clearAll = () => setQuery({ ...EMPTY_QUERY, tab: query.tab });
  const extra = filterCount(query);
  const searching = !!query.q.trim();

  function loadMore() {
    if (!list.cursor) return;
    const mine = ticket.current;
    startPaging(async () => {
      const res = await loadAdminBookings({ ...listQuery(query), cursor: list.cursor! });
      if (mine !== ticket.current) return;
      if (!res.ok || !res.data) return void toast.error(res.ok ? "Couldn't load more" : res.error);
      setList((l) => ({ items: [...l.items, ...res.data!.items.filter((n) => !l.items.some((o) => o.id === n.id))], cursor: res.data!.nextCursor }));
    });
  }

  const tabCount = (id: TabId) => (counts ? (id === "all" ? counts.all : id === "today" ? counts.today : (counts[id] ?? null)) : null);
  const shown = tabCount(query.tab);
  const exportHref = `/dashboard/admin/bookings/export?${new URLSearchParams(listQuery(query))}`;

  return (
    <div className="min-h-0 flex-1 overflow-y-auto p-4 md:p-5">
      {todo && todo.length > 0 && (
        <ul aria-label="To do" className="mb-4 flex flex-wrap gap-2">
          {todo.map((t) => (
            <li key={t.href + t.label}>
              <button
                type="button"
                onClick={() => setQuery({ ...EMPTY_QUERY, tab: "needs-driver", urgent: true })}
                className={cn("inline-flex h-9 items-center gap-2 rounded-full px-3.5 text-[13px] font-medium ring-1 transition-colors", t.tone === "danger" ? "bg-destructive/10 text-destructive ring-destructive/20 hover:bg-destructive/15" : "bg-card ring-foreground/10 hover:bg-muted")}
              >
                <span className="tabular-nums">{t.count}</span> {t.label}
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-semibold tracking-tight md:text-2xl">Bookings</h1>
        <div className="flex items-center gap-1.5">
          <SortMenu sort={sort} onPick={(s) => change({ sort: s })} />
          <a
            href={exportHref}
            download
            aria-disabled={shown === 0}
            className={cn("inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-medium outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring/50", shown === 0 && "pointer-events-none opacity-50")}
          >
            <Download aria-hidden className="size-3.5" />Export CSV
          </a>
        </div>
      </div>

      {/* Tabs: where a ride is in its life, each with how many match the filters. */}
      <div ref={tabs} role="tablist" aria-label="Bookings by stage" className="-mx-4 mb-3 flex gap-1 overflow-x-auto px-4 pb-1 [scrollbar-width:none] md:mx-0 md:px-0">
        {TABS.map((t) => {
          const n = tabCount(t.id);
          const on = query.tab === t.id;
          return (
            <button
              key={t.id} type="button" role="tab" aria-selected={on} onClick={() => pickTab(t.id)}
              className={cn(
                "inline-flex h-9 shrink-0 items-center gap-2 rounded-full px-3.5 text-[13px] font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring/50",
                on ? "bg-foreground text-background" : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              {t.label}
              {n !== null && (
                <span className={cn(
                  "min-w-5 rounded-full px-1.5 text-center text-[11px] tabular-nums",
                  on ? "bg-background/20" : ACTION_TABS.includes(t.id) && n > 0 ? "bg-orange-500/15 text-orange-800 dark:text-orange-300" : "bg-muted",
                )}>{n}</span>
              )}
            </button>
          );
        })}
      </div>

      <div role="search" aria-label="Search and filter bookings" className="mb-3 flex flex-wrap items-center gap-2">
        <div className="relative min-w-56 flex-1">
          <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search" value={query.q} maxLength={80} placeholder="Search by reference, rider, driver, fleet or place" aria-label="Search bookings"
            onChange={(e) => change({ q: e.target.value })} className="h-9 rounded-full pl-9 text-sm"
          />
        </div>
        {query.tab === "today" ? (
          <span className={cn(FIELD, "inline-flex items-center text-muted-foreground")}>Pickup today</span>
        ) : (
          <select aria-label="Pickup date" value={query.date} onChange={(e) => pickDate(e.target.value as DateId)} className={FIELD}>
            {DATES.map((d) => <option key={d.id} value={d.id}>{d.id ? d.label : "Any pickup date"}</option>)}
          </select>
        )}
        {query.date === "custom" && query.tab !== "today" && (
          <span className="inline-flex items-center gap-1.5 text-sm">
            <input type="date" aria-label="From" value={query.dateFrom} max={query.dateTo || undefined} onChange={(e) => change({ dateFrom: e.target.value })} className={FIELD} />
            <span className="text-muted-foreground">to</span>
            <input type="date" aria-label="To" value={query.dateTo} min={query.dateFrom || undefined} onChange={(e) => change({ dateTo: e.target.value })} className={FIELD} />
          </span>
        )}
        <FiltersMenu query={query} menus={menus} count={FILTER_KEYS.filter((k) => query[k]).length} onChange={change} />
        {(loading || paging) && <Loader2 aria-label="Loading" className="size-4 animate-spin text-muted-foreground" />}
      </div>

      {/* What's narrowing the list, each removable. */}
      {(extra > 0 || searching) && (
        <ul aria-label="Active filters" className="mb-3 flex flex-wrap items-center gap-1.5">
          {searching && <Chip label={`“${query.q.trim()}”`} onClear={() => change({ q: "" })} />}
          {query.date && query.tab !== "today" && (
            <Chip
              label={query.date === "custom" ? `Pickup ${query.dateFrom || "…"} to ${query.dateTo || "…"}` : `Pickup: ${DATES.find((d) => d.id === query.date)?.label}`}
              onClear={() => change({ date: "", dateFrom: "", dateTo: "" })}
            />
          )}
          {query.urgent && <Chip tone="danger" label="Starting soon" onClear={() => change({ urgent: false })} />}
          {FILTER_KEYS.filter((k) => query[k]).map((k) => (
            <Chip key={k} label={`${menus[k].label}: ${menus[k].options.find((o) => o.value === query[k])?.label ?? "selected"}`} onClear={() => change({ [k]: "" })} />
          ))}
          <li><Button type="button" variant="ghost" size="sm" className="h-8 rounded-full text-[13px]" onClick={clearAll}>Clear all</Button></li>
        </ul>
      )}

      <p className="mb-2 text-xs text-muted-foreground" aria-live="polite">
        {loading || booting ? "Loading…" : shown === null ? `${list.items.length}${list.cursor ? "+" : ""} rides` : `${shown} ${shown === 1 ? "ride" : "rides"}`}
        {" · "}{SORTS.find((s) => s.id === sort)?.label}
      </p>

      <div className={cn("transition-opacity", loading && "opacity-60")}>
        {booting ? (
          <div className="grid place-items-center rounded-2xl bg-card px-6 py-16 ring-1 ring-foreground/5"><Loader2 aria-label="Loading bookings" className="size-5 animate-spin text-muted-foreground" /></div>
        ) : list.items.length > 0 ? (
          <BookingTable items={list.items} />
        ) : (
          <div className="grid place-items-center rounded-2xl bg-card px-6 py-16 text-center ring-1 ring-foreground/5">
            <SearchX aria-hidden className="mb-3 size-7 text-muted-foreground" />
            <p className="font-semibold">{extra || searching ? "Nothing matches" : EMPTY[query.tab]}</p>
            {(extra > 0 || searching) && (
              <>
                <p className="mt-1 text-sm text-muted-foreground">Try another tab, or clear a filter.</p>
                <Button onClick={clearAll} className="mt-5 rounded-full px-5">Clear filters</Button>
              </>
            )}
          </div>
        )}
      </div>

      {list.cursor && list.items.length > 0 && (
        <div className="mt-5 flex justify-center">
          <Button type="button" variant="outline" className="rounded-full px-5" disabled={paging} onClick={loadMore}>
            {paging && <Loader2 aria-hidden className="size-3.5 animate-spin" />}Show more
          </Button>
        </div>
      )}
    </div>
  );
}

function Chip({ label, onClear, tone }: { label: string; onClear: () => void; tone?: "danger" }) {
  return (
    <li>
      <span className={cn("inline-flex h-8 items-center gap-1 rounded-full pl-3 pr-1 text-[13px] ring-1", tone === "danger" ? "bg-destructive/10 text-destructive ring-destructive/20" : "bg-muted/60 ring-foreground/10")}>
        {label}
        <button type="button" onClick={onClear} aria-label={`Remove ${label}`} className="grid size-6 place-items-center rounded-full outline-none hover:bg-foreground/10 focus-visible:ring-2 focus-visible:ring-ring/50">
          <X aria-hidden className="size-3.5" />
        </button>
      </span>
    </li>
  );
}

function SortMenu({ sort, onPick }: { sort: SortId; onPick: (s: SortId) => void }) {
  const [open, setOpen] = useState(false);
  const label = SORTS.find((s) => s.id === sort)?.label;
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger aria-label={`Sort: ${label}`} className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-[13px] font-medium outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring/50">
        <span className="hidden sm:inline">{label}</span><span className="sm:hidden">Sort</span>
        <ChevronDown aria-hidden className={cn("size-3.5 text-muted-foreground transition-transform", open && "rotate-180")} />
      </PopoverTrigger>
      <PopoverContent align="end" sideOffset={6} className="w-56 gap-0.5 rounded-xl p-1.5">
        {SORTS.map((s) => (
          <button key={s.id} type="button" onClick={() => { onPick(s.id); setOpen(false); }} className="flex h-9 items-center justify-between rounded-lg px-2.5 text-left text-[13px] outline-none hover:bg-muted focus-visible:bg-muted">
            {s.label}
            {sort === s.id && <Check aria-hidden className="size-3.5 text-brand-ink" />}
          </button>
        ))}
      </PopoverContent>
    </Popover>
  );
}

/** The filters beyond tab, search and date, each a list to pick one from. */
function FiltersMenu({ query, menus, count, onChange }: {
  query: BookingQuery; menus: ReturnType<typeof useFilterMenus>; count: number; onChange: (patch: Partial<BookingQuery>) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger className={cn("inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-medium outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring/50", count > 0 && "border-foreground")}>
        <SlidersHorizontal aria-hidden className="size-3.5" />Filters
        {count > 0 && <span className="min-w-5 rounded-full bg-foreground px-1.5 text-center text-[11px] tabular-nums text-background">{count}</span>}
      </PopoverTrigger>
      <PopoverContent align="end" sideOffset={6} className="w-[min(22rem,calc(100vw-2rem))] rounded-2xl p-4">
        <div className="grid gap-3 sm:grid-cols-2">
          {(Object.keys(menus) as FilterKey[]).map((k) => (
            <label key={k} className="grid gap-1 text-xs font-medium text-muted-foreground">
              {menus[k].label}
              <select value={query[k]} onChange={(e) => onChange({ [k]: e.target.value })} className={cn(FIELD, "w-full rounded-lg text-foreground")}>
                <option value="">Any</option>
                {menus[k].options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </label>
          ))}
        </div>
        <div className="mt-4 flex items-center justify-between">
          <Button type="button" variant="ghost" size="sm" className="rounded-full" disabled={!count} onClick={() => onChange(Object.fromEntries(FILTER_KEYS.map((k) => [k, ""])))}>Reset</Button>
          <Button type="button" size="sm" className="rounded-full px-4" onClick={() => setOpen(false)}>Done</Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check, ChevronDown, Inbox, Info, Loader2, Plus, Search, SearchX, SlidersHorizontal, X } from "lucide-react";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import { runOp } from "@/lib/dashboards/actions";
import { loadWork } from "@/lib/dashboards/lists";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { WorkItem, WorkspaceData } from "@/lib/dashboards/types";
import { cn } from "@/lib/utils";
import { AvailabilitySwitch } from "./availability-switch";
import { FilterPanel, type Filters } from "./filter-panel";
import { BookingTable } from "./booking-table";
import { WorkCard } from "./work-card";

type SortId = "closest" | "low" | "high" | "rating";

/**
 * Reloads the list every `every` ms while the tab is visible (and at once when
 * it comes back into view), and says so when a new job shows up. Drivers' jobs only.
 */
function useLiveList(items: WorkItem[], every: number | undefined) {
  const router = useRouter();
  useEffect(() => {
    if (!every) return;
    const refresh = () => { if (document.visibilityState === "visible") router.refresh(); };
    const timer = setInterval(refresh, every);
    document.addEventListener("visibilitychange", refresh);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", refresh); };
  }, [every, router]);

  const seen = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (!every) return;
    const ids = new Set(items.map((i) => i.id));
    const fresh = seen.current ? items.filter((i) => !seen.current!.has(i.id)) : [];
    seen.current = ids;
    if (fresh.length === 1) toast.info(`New job: ${fresh[0].title}`, { description: fresh[0].subtitle });
    else if (fresh.length > 1) toast.info(`${fresh.length} new jobs`);
  }, [items, every]);
}

export function WorkspaceView({ workspace }: { workspace: WorkspaceData }) {
  const { items: baseItems, filters: groups, noun, nounOne, priceLabel, favourites, closestLabel, notice, empty, server, refreshEvery, availability, layout, noPriceRange, action, todo } = workspace;
  useLiveList(baseItems, refreshEvery);
  const params = useSearchParams();
  const [found, setFound] = useState<{ base: WorkItem[]; items: WorkItem[]; cursor: string | null } | null>(null);
  const [search, setSearch] = useState<ServerSearch>(() => ({
    ...NO_SEARCH, driverId: params.get("driverId") ?? "", providerId: params.get("providerId") ?? "", urgent: params.get("urgent") === "1",
  }));
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [loadingMore, startLoading] = useTransition();
  // What the server sent for the current search; stale once the page refreshes with new bookings.
  const current = found && found.base === baseItems ? found : null;
  const items = current?.items ?? baseItems;
  const cursor = current ? current.cursor : server?.nextCursor ?? null;
  const searching = !!server && !isNoSearch(search);
  const ticket = useRef(0);

  function ask(next: ServerSearch, after: string | null) {
    const mine = ++ticket.current;
    startLoading(async () => {
      const res = await loadWork({
        ...(next.q.trim() ? { q: next.q.trim() } : {}),
        ...(next.month ? monthRange(next.month) : {}),
        ...(next.driverId ? { driverId: next.driverId } : {}),
        ...(next.providerId ? { providerId: next.providerId } : {}),
        ...(next.urgent ? { urgent: "1" } : {}),
        ...(after ? { cursor: after } : {}),
      });
      if (mine !== ticket.current) return;
      if (!res.ok || !res.data) return void toast.error(res.ok ? "Couldn't load bookings" : res.error);
      const fresh = res.data.items;
      setFound((old) => ({
        base: baseItems,
        items: after && old ? [...old.items, ...fresh.filter((f) => !old.items.some((o) => o.id === f.id))] : fresh,
        cursor: res.data!.nextCursor,
      }));
    });
  }

  function changeSearch(next: ServerSearch, now: boolean) {
    setSearch(next);
    if (isNoSearch(next)) { ticket.current++; setFound(null); return; }
    if (now) ask(next, null);
  }
  // Typing waits a moment; a link with ?driverId= or ?providerId= asks on arrival.
  const typedOnce = useRef(false);
  useEffect(() => {
    if (!server) return;
    if (!typedOnce.current) {
      typedOnce.current = true;
      if (!isNoSearch(search)) ask(search, null);
      return;
    }
    const t = setTimeout(() => (isNoSearch(search) ? undefined : ask(search, null)), 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search.q]);

  const bounds = useMemo<[number, number]>(() => {
    const prices = items.map((i) => i.price);
    if (prices.length === 0) return [0, 1];
    const lo = Math.floor(Math.min(...prices));
    return [lo, Math.max(lo + 1, Math.ceil(Math.max(...prices)))];
  }, [items]);
  const initial: Filters = { selected: {}, range: bounds, favouritesOnly: false };
  // A link can open the view already filtered, e.g. ?status=Finding a driver from the admin overview.
  const wanted = params.get("status");
  const linked = wanted && groups.some((g) => g.key === "Status") && items.some((i) => i.facets.Status === wanted) ? wanted : null;

  const [filters, setFilters] = useState<Filters>(linked ? { ...initial, selected: { Status: [linked] } } : initial);
  // When the list changes (a refresh brings new jobs), a price range nobody narrowed widens
  // with it, so new items aren't hidden by the range of the old ones.
  const [lastBounds, setLastBounds] = useState(bounds);
  if (lastBounds[0] !== bounds[0] || lastBounds[1] !== bounds[1]) {
    setLastBounds(bounds);
    if (filters.range[0] === lastBounds[0] && filters.range[1] === lastBounds[1]) setFilters({ ...filters, range: bounds });
  }
  const [sort, setSort] = useState<SortId>("closest");
  const [sortOpen, setSortOpen] = useState(false);
  const [saved, setSaved] = useState<string[]>([]);
  const [done, setDone] = useState<string[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const router = useRouter();

  function act(id: string) {
    const item = items.find((i) => i.id === id);
    if (!item?.action) return;
    const { op, done: doneLabel } = item.action;
    setBusy(id);
    startTransition(async () => {
      const res = await runOp(op);
      setBusy(null);
      if (!res.ok) {
        toast.error(res.error);
        router.refresh();
        return;
      }
      setDone((d) => [...d, id]);
      toast.success(`${item.title}: ${doneLabel}`);
      router.refresh();
    });
  }

  const hasRatings = items.some((i) => i.rating !== undefined);
  const sorts: { id: SortId; label: string }[] = [
    { id: "closest", label: closestLabel },
    { id: "low", label: "Lowest price" },
    { id: "high", label: "Highest price" },
    ...(hasRatings ? [{ id: "rating" as const, label: "Top rated" }] : []),
  ];
  // Fleet and queue views rank their default sort by value rather than distance.
  const defaultDescending = closestLabel !== "Closest to me" && closestLabel !== "Shortest trip";

  const visible = useMemo(() => {
    const result = items.filter((item) => {
      if (!noPriceRange && (item.price < filters.range[0] || item.price > filters.range[1])) return false;
      if (filters.favouritesOnly && !saved.includes(item.id)) return false;
      return groups.every((g) => {
        const chosen = filters.selected[g.key] ?? [];
        return chosen.length === 0 || chosen.includes(item.facets[g.key]);
      });
    });
    return result.sort((a, b) => {
      if (sort === "low") return a.price - b.price;
      if (sort === "high") return b.price - a.price;
      if (sort === "rating") return (b.rating ?? 0) - (a.rating ?? 0);
      return defaultDescending ? b.distance - a.distance : a.distance - b.distance;
    });
  }, [items, groups, filters, saved, sort, defaultDescending, noPriceRange]);

  const activeCount = Object.values(filters.selected).reduce((n, v) => n + v.length, 0)
    + (!noPriceRange && (filters.range[0] !== bounds[0] || filters.range[1] !== bounds[1]) ? 1 : 0)
    + (filters.favouritesOnly ? 1 : 0);
  const reset = () => setFilters(initial);

  const panel = (
    <FilterPanel
      groups={groups} items={items} priceLabel={noPriceRange ? undefined : priceLabel} bounds={bounds} filters={filters}
      showFavourites={favourites} onChange={setFilters} onReset={reset} dirty={activeCount > 0}
    />
  );

  if (items.length === 0 && !searching) {
    return (
      <div className="min-h-0 flex-1 overflow-y-auto p-4 md:p-5">
        {notice && <Notice text={notice} />}
        {availability && <AvailabilitySwitch {...availability} />}
        <div className="grid place-items-center rounded-2xl bg-card px-6 py-20 text-center ring-1 ring-foreground/5">
          <Inbox aria-hidden className="mb-3 size-7 text-muted-foreground" />
          <h1 className="font-semibold">{empty.title}</h1>
          <p className="mt-1 max-w-md whitespace-pre-line text-sm text-muted-foreground">{empty.text}</p>
          {(empty.href ?? action?.href) && <Link href={(empty.href ?? action?.href)!} className={cn(buttonVariants(), "mt-5 rounded-full px-5")}>{empty.href ? empty.cta : action?.label}</Link>}
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1">
      <aside aria-label="Filters" className="hidden w-72 shrink-0 overflow-y-auto border-r bg-background xl:block">{panel}</aside>

      <div className="min-w-0 flex-1 overflow-y-auto p-4 md:p-5">
        {notice && <Notice text={notice} />}
        {availability && <AvailabilitySwitch {...availability} />}
        {todo && todo.length > 0 && <TodoStrip items={todo} />}
        {server && (
          <div role="search" aria-label="Search bookings" className="mb-4 flex flex-wrap items-center gap-2">
            <div className="relative min-w-56 flex-1">
              <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search" value={search.q} placeholder={server.search} aria-label={server.search} maxLength={80}
                onChange={(e) => changeSearch({ ...search, q: e.target.value }, false)}
                className="h-9 rounded-full pl-9 text-sm"
              />
            </div>
            <select aria-label="Month" value={search.month} onChange={(e) => changeSearch({ ...search, month: e.target.value }, true)} className="h-9 rounded-full border border-input bg-background px-3 text-sm shadow-xs outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
              <option value="">Any month</option>
              {months.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
            </select>
            {search.urgent && (
              <Button type="button" variant="secondary" size="sm" className="h-9 rounded-full text-destructive" onClick={() => changeSearch({ ...search, urgent: false }, true)}>
                Starting soon, no driver <X aria-hidden className="size-3.5" />
              </Button>
            )}
            {(search.driverId || search.providerId) && (
              <Button type="button" variant="secondary" size="sm" className="h-9 rounded-full" onClick={() => changeSearch({ ...search, driverId: "", providerId: "" }, true)}>
                {search.driverId ? "One driver's rides" : "One fleet's rides"} <X aria-hidden className="size-3.5" />
              </Button>
            )}
            {searching && <Button type="button" variant="ghost" size="sm" className="h-9 rounded-full" onClick={() => changeSearch(NO_SEARCH, true)}>Clear search</Button>}
            {loadingMore && <Loader2 aria-label="Loading" className="size-4 animate-spin text-muted-foreground" />}
          </div>
        )}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-xl font-semibold tracking-tight md:text-2xl">
            <motion.span key={visible.length} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }} className="inline-block tabular-nums">{visible.length}</motion.span>{" "}
            {visible.length === 1 ? nounOne : noun}
          </h1>
          <div className="flex items-center gap-2">
            {action && (
              <Link href={action.href} className={cn(buttonVariants(), "h-9 rounded-full px-4 text-[13px]")}>
                <Plus aria-hidden className="size-3.5" />{action.label}
              </Link>
            )}
            <Button
              type="button" variant="outline" className="h-9 rounded-full px-3.5 text-[13px] xl:hidden"
              aria-expanded={filtersOpen} aria-controls="workspace-filters" onClick={() => setFiltersOpen((o) => !o)}
            >
              <SlidersHorizontal aria-hidden className="size-3.5" />
              Filters{activeCount > 0 && <span className="grid size-4.5 place-items-center rounded-full bg-primary text-[10px] text-primary-foreground">{activeCount}</span>}
              <ChevronDown aria-hidden className={cn("size-3.5 transition-transform", filtersOpen && "rotate-180")} />
            </Button>
            <Popover open={sortOpen} onOpenChange={setSortOpen}>
              <PopoverTrigger aria-label={`Sort by ${sorts.find((s) => s.id === sort)?.label}`} className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-[13px] font-medium outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring/50">
                {sorts.find((s) => s.id === sort)?.label}
                <ChevronDown aria-hidden className={cn("size-3.5 text-muted-foreground transition-transform", sortOpen && "rotate-180")} />
              </PopoverTrigger>
              <PopoverContent align="end" sideOffset={6} className="w-48 gap-0.5 rounded-xl p-1.5">
                {sorts.map((s) => (
                  <button key={s.id} type="button" onClick={() => { setSort(s.id); setSortOpen(false); }} className="flex h-9 items-center justify-between rounded-lg px-2.5 text-left text-[13px] outline-none hover:bg-muted focus-visible:bg-muted">
                    {s.label}
                    {sort === s.id && <Check aria-hidden className="size-3.5 text-brand-ink" />}
                  </button>
                ))}
              </PopoverContent>
            </Popover>
          </div>
        </div>

        <AnimatePresence initial={false}>
          {filtersOpen && (
            <motion.div
              id="workspace-filters" key="filters"
              initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.22 }}
              className="mb-4 overflow-hidden rounded-2xl bg-card ring-1 ring-foreground/5 xl:hidden"
            >
              {panel}
            </motion.div>
          )}
        </AnimatePresence>

        {visible.length > 0 && layout === "table" ? (
          <BookingTable items={visible} />
        ) : visible.length > 0 ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 2xl:grid-cols-3 min-[1120px]:grid-cols-3">
            <AnimatePresence mode="popLayout" initial={false}>
              {visible.map((item, i) => (
                <WorkCard
                  key={item.id} item={item} index={i}
                  favourite={favourites ? saved.includes(item.id) : undefined}
                  onFavourite={favourites ? () => setSaved((s) => (s.includes(item.id) ? s.filter((v) => v !== item.id) : [...s, item.id])) : undefined}
                  done={done.includes(item.id)}
                  pending={busy === item.id}
                  onAction={() => act(item.id)}
                />
              ))}
            </AnimatePresence>
          </div>
        ) : (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="grid place-items-center rounded-2xl bg-card px-6 py-20 text-center ring-1 ring-foreground/5">
            <SearchX aria-hidden className="mb-3 size-7 text-muted-foreground" />
            <p className="font-semibold">{loadingMore ? "Searching…" : "Nothing matches"}</p>
            <p className="mt-1 text-sm text-muted-foreground">{searching ? "Try another search, month or clearing the search." : "Try widening the range or clearing a filter."}</p>
            <Button onClick={() => { reset(); if (searching) changeSearch(NO_SEARCH, true); }} className="mt-5 rounded-full px-5">Reset filters</Button>
          </motion.div>
        )}
        {server && cursor && visible.length > 0 && (
          <div className="mt-5 flex justify-center">
            <Button type="button" variant="outline" className="rounded-full px-5" disabled={loadingMore} onClick={() => ask(search, cursor)}>
              {loadingMore && <Loader2 aria-hidden className="size-3.5 animate-spin" />}Load older bookings
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

type ServerSearch = { q: string; month: string; driverId: string; providerId: string; urgent: boolean };
const NO_SEARCH: ServerSearch = { q: "", month: "", driverId: "", providerId: "", urgent: false };
const isNoSearch = (s: ServerSearch) => !s.q.trim() && !s.month && !s.driverId && !s.providerId && !s.urgent;

/** Things to do now, as links: cars in review, cars with no driver, papers due. */
function TodoStrip({ items }: { items: NonNullable<WorkspaceData["todo"]> }) {
  return (
    <ul aria-label="To do" className="mb-4 flex flex-wrap gap-2">
      {items.map((t) => (
        <li key={t.href + t.label}>
          <Link
            href={t.href}
            className={cn(
              "inline-flex h-9 items-center gap-2 rounded-full px-3.5 text-[13px] font-medium ring-1 transition-colors",
              t.tone === "danger" ? "bg-destructive/10 text-destructive ring-destructive/20 hover:bg-destructive/15" : "bg-card ring-foreground/10 hover:bg-muted",
            )}
          >
            <span className="tabular-nums">{t.count}</span> {t.label}
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** The last 12 months, newest first, as "YYYY-MM" with a label like "Dec 2026". */
const months = Array.from({ length: 12 }, (_, i) => {
  const now = new Date();
  const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
  return { value: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`, label: d.toLocaleDateString("en-US", { month: "short", year: "numeric" }) };
});
/** A month ("YYYY-MM") as from/to instants in the viewer's own time zone. */
function monthRange(month: string) {
  const [y, m] = month.split("-").map(Number);
  return { from: new Date(y, m - 1, 1).toISOString(), to: new Date(y, m, 1).toISOString() };
}

export function Notice({ text }: { text: string }) {
  return (
    <p role="status" className="mb-4 flex items-start gap-2.5 rounded-2xl bg-primary/10 px-4 py-3 text-sm">
      <Info aria-hidden className="mt-0.5 size-4 shrink-0 text-brand-ink" />
      {text}
    </p>
  );
}

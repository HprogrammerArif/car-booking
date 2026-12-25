"use client";

import { useId } from "react";
import { Check, ChevronDown, Heart, X } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { FilterGroup, WorkItem } from "@/lib/dashboards/types";
import { usd } from "@/lib/format";
import { cn } from "@/lib/utils";
import { PriceHistogram } from "./price-histogram";

export type Filters = { selected: Record<string, string[]>; range: [number, number]; favouritesOnly: boolean };

const chip = "inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 text-[13px] font-medium outline-none ring-1 transition-colors focus-visible:ring-2 focus-visible:ring-ring/50";
const chipOff = "bg-background ring-foreground/10 hover:bg-muted";
const chipOn = "bg-primary/15 ring-primary/40 text-foreground";

/** A filter button that opens its choices underneath. `count` is how many are picked. */
function FilterButton({ label, count, active, wide, children }: { label: string; count?: number; active: boolean; wide?: boolean; children: React.ReactNode }) {
  return (
    <Popover>
      <PopoverTrigger className={cn(chip, active ? chipOn : chipOff)}>
        {label}
        {!!count && <span className="grid size-4.5 place-items-center rounded-full bg-primary text-[10px] tabular-nums text-primary-foreground">{count}</span>}
        <ChevronDown aria-hidden className="size-3.5 text-muted-foreground" />
      </PopoverTrigger>
      <PopoverContent align="start" sideOffset={6} className={cn("gap-0.5 rounded-xl", wide ? "w-80 p-3" : "w-56 p-1.5")}>
        {children}
      </PopoverContent>
    </Popover>
  );
}

/**
 * The list's filters as a row of buttons, each opening its choices: one per
 * group (status, class…), the price range, and favourites. Sits in the toolbar.
 */
export function FilterBar({ groups, items, priceLabel, bounds, filters, showFavourites, onChange, onReset, dirty }: {
  groups: FilterGroup[];
  items: WorkItem[];
  /** Unset: no price range. */
  priceLabel?: string;
  bounds: [number, number];
  filters: Filters;
  showFavourites?: boolean;
  onChange: (next: Filters) => void;
  onReset: () => void;
  dirty: boolean;
}) {
  const uid = useId();
  const setValues = (key: string, values: string[]) => onChange({ ...filters, selected: { ...filters.selected, [key]: values } });
  const toggle = (key: string, option: string) => {
    const current = filters.selected[key] ?? [];
    setValues(key, current.includes(option) ? current.filter((v) => v !== option) : [...current, option]);
  };
  const priceNarrowed = filters.range[0] !== bounds[0] || filters.range[1] !== bounds[1];

  return (
    <>
      {groups.map((group) => {
        const options = [...new Set(items.map((i) => i.facets[group.key]))].filter(Boolean);
        if (options.length === 0) return null;
        const current = filters.selected[group.key] ?? [];
        if (group.kind === "checks") {
          return (
            <FilterButton key={group.key} label={group.label} count={current.length} active={current.length > 0}>
              {options.map((o) => {
                const id = `${uid}-${group.key}-${o}`;
                return (
                  <label key={o} htmlFor={id} className="flex h-9 cursor-pointer items-center gap-2.5 rounded-lg px-2.5 text-[13px] hover:bg-muted">
                    <Checkbox id={id} checked={current.includes(o)} onCheckedChange={() => toggle(group.key, o)} />
                    <span className="truncate">{o}</span>
                  </label>
                );
              })}
              {current.length > 0 && (
                <button type="button" onClick={() => setValues(group.key, [])} className="mt-0.5 flex h-8 items-center rounded-lg px-2.5 text-left text-xs text-muted-foreground hover:bg-muted hover:text-foreground">Clear</button>
              )}
            </FilterButton>
          );
        }
        return (
          <FilterButton key={group.key} label={current[0] ?? group.label} active={current.length > 0}>
            <div role="radiogroup" aria-label={group.label} className="flex flex-col gap-0.5">
              {["Any", ...options].map((o) => {
                const on = o === "Any" ? current.length === 0 : current[0] === o;
                return (
                  <button
                    key={o} type="button" role="radio" aria-checked={on}
                    onClick={() => setValues(group.key, o === "Any" ? [] : [o])}
                    className="flex h-9 items-center justify-between rounded-lg px-2.5 text-left text-[13px] outline-none hover:bg-muted focus-visible:bg-muted"
                  >
                    {o === "Any" ? `Any ${group.label.toLowerCase()}` : o}
                    {on && <Check aria-hidden className="size-3.5 text-brand-ink" />}
                  </button>
                );
              })}
            </div>
          </FilterButton>
        );
      })}

      {priceLabel && items.length > 1 && (
        <FilterButton label={priceNarrowed ? `${usd(filters.range[0])} – ${usd(filters.range[1])}` : priceLabel} active={priceNarrowed} wide>
          <PriceHistogram label={priceLabel} prices={items.map((i) => i.price)} bounds={bounds} value={filters.range} onChange={(range) => onChange({ ...filters, range })} />
        </FilterButton>
      )}

      {showFavourites && (
        <button
          type="button" aria-pressed={filters.favouritesOnly}
          onClick={() => onChange({ ...filters, favouritesOnly: !filters.favouritesOnly })}
          className={cn(chip, filters.favouritesOnly ? chipOn : chipOff)}
        >
          <Heart aria-hidden className={cn("size-3.5", filters.favouritesOnly && "fill-current")} />Favourites
        </button>
      )}

      {dirty && (
        <button type="button" onClick={onReset} className="inline-flex h-9 items-center gap-1 rounded-full px-2.5 text-[13px] text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50">
          Clear filters <X aria-hidden className="size-3.5" />
        </button>
      )}
    </>
  );
}

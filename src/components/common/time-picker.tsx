"use client";

import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { ChevronDown, Clock } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

const STEP_MINUTES = 15;

/** Every pickup slot in a day, as `HH:mm`. */
const SLOTS = Array.from({ length: (24 * 60) / STEP_MINUTES }, (_, i) => {
  const m = i * STEP_MINUTES;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
});

/** How far the list fades at an edge that has more times beyond it. */
const FADE = "1.75rem";

/** `HH:mm` as "9:15 AM". */
export function formatTimeLabel(value?: string) {
  const match = value?.match(/^(\d{2}):(\d{2})$/);
  if (!match) return "";
  const h = Number(match[1]);
  return `${h % 12 || 12}:${match[2]} ${h < 12 ? "AM" : "PM"}`;
}

type Slot = { time: string; tomorrow: boolean };

/**
 * Themed time picker: a popover list of 15-minute slots. `value` is `HH:mm`.
 * Only slots from `minTime` on are listed, such as the rest of today. With
 * `onPickTomorrow`, the list then carries on into tomorrow's times, so a rider
 * booking late in the evening can still reach the morning.
 */
export function TimePicker({ id, value, onChange, onPickTomorrow, minTime, placeholder = "Select a time", invalid, variant = "field", popoverClassName }: {
  id: string;
  value?: string;
  onChange: (value: string) => void;
  /** Called with a time picked from the Tomorrow section; the caller moves the date to tomorrow. */
  onPickTomorrow?: (value: string) => void;
  minTime?: string;
  placeholder?: string;
  invalid?: boolean;
  /** `bare` drops the border and icons, for a trigger sitting inside a labelled segment of its own. */
  variant?: "field" | "bare";
  /** Extra classes for the popup, e.g. `dark` when the trigger sits in a dark-themed section. */
  popoverClassName?: string;
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  // Whether there are more times above and below what's in view, to fade those edges.
  const [more, setMore] = useState({ above: false, below: false });
  const listRef = useRef<HTMLDivElement>(null);
  const label = formatTimeLabel(value);
  const today: Slot[] = (minTime ? SLOTS.filter((slot) => slot >= minTime) : SLOTS).map((time) => ({ time, tomorrow: false }));
  const withTomorrow = !!minTime && !!onPickTomorrow;
  const slots: Slot[] = withTomorrow ? [...today, ...SLOTS.map((time) => ({ time, tomorrow: true }))] : today;

  function handleOpenChange(next: boolean) {
    setOpen(next);
    if (next) setActive(Math.max(0, value ? today.findIndex((s) => s.time === value) : -1));
  }

  const measure = useCallback((list: HTMLElement) => {
    const above = list.scrollTop > 1;
    const below = list.scrollTop + list.clientHeight < list.scrollHeight - 1;
    setMore((m) => (m.above === above && m.below === below ? m : { above, below }));
  }, []);

  // Centre the chosen slot when the popup mounts (it renders in a portal, so this runs as a ref callback).
  // Stable, so it runs only when the list mounts, not on every hover re-render.
  const placeList = useCallback((list: HTMLDivElement | null) => {
    listRef.current = list;
    if (!list) return;
    const el = list.querySelector<HTMLElement>('[aria-selected="true"]');
    if (el) list.scrollTop = el.offsetTop - list.clientHeight / 2 + el.offsetHeight / 2;
    measure(list);
  }, [measure]);

  // Then keep the keyboard-highlighted slot in view as it moves.
  useEffect(() => {
    if (open && active >= 0) document.getElementById(`${id}-slot-${active}`)?.scrollIntoView({ block: "nearest" });
  }, [open, active, id]);

  function pick(slot: Slot) {
    if (slot.tomorrow) onPickTomorrow?.(slot.time);
    else onChange(slot.time);
    setOpen(false);
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(a + 1, slots.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
    else if (e.key === "Enter" && slots[active]) { e.preventDefault(); pick(slots[active]); }
  }

  const mask = more.above && more.below
    ? `linear-gradient(to bottom, transparent, black ${FADE}, black calc(100% - ${FADE}), transparent)`
    : more.above ? `linear-gradient(to bottom, transparent, black ${FADE})`
      : more.below ? `linear-gradient(to bottom, black calc(100% - ${FADE}), transparent)`
        : undefined;

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger
        id={id}
        aria-invalid={invalid}
        onKeyDown={(e) => { if (e.key === "ArrowDown" && !open) { e.preventDefault(); handleOpenChange(true); } }}
        className={variant === "bare" ? cn(
          "block w-full truncate rounded-md bg-transparent text-left text-[15px] outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
          !label && "text-muted-foreground",
        ) : cn(
          "flex h-12 w-full min-w-0 items-center gap-2 rounded-xl border border-input bg-background shadow-xs px-3 text-left sm:gap-3 sm:px-4 text-base outline-none transition-colors hover:border-foreground/30 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 data-popup-open:border-ring data-popup-open:ring-3 data-popup-open:ring-ring/50 md:text-sm dark:bg-input/30",
          invalid && "border-destructive ring-3 ring-destructive/20 hover:border-destructive focus-visible:border-destructive focus-visible:ring-destructive/20 dark:border-destructive/50 dark:ring-destructive/40",
        )}
      >
        {variant === "bare" ? (label || placeholder) : (
          <>
            <Clock aria-hidden className="size-[18px] shrink-0 text-muted-foreground" />
            <span className={cn("min-w-0 flex-1 truncate", !label && "text-muted-foreground")}>{label || placeholder}</span>
            <ChevronDown aria-hidden className={cn("size-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} />
          </>
        )}
      </PopoverTrigger>

      <PopoverContent align="start" sideOffset={8} initialFocus={listRef} className={cn("w-44 rounded-2xl p-1.5", popoverClassName)}>
        <div
          ref={placeList}
          tabIndex={-1}
          role="listbox"
          aria-label="Pickup time"
          aria-activedescendant={active >= 0 ? `${id}-slot-${active}` : undefined}
          onKeyDown={onKeyDown}
          onScroll={(e) => measure(e.currentTarget)}
          style={mask ? { maskImage: mask, WebkitMaskImage: mask } : undefined}
          className="relative max-h-64 overflow-y-auto overscroll-contain outline-none [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {today.length === 0 && (
            <p className="px-3 py-2 text-sm text-muted-foreground">{withTomorrow ? "No times left today." : "No times left today. Pick another date."}</p>
          )}
          {slots.map((slot, i) => {
            const selected = !slot.tomorrow && slot.time === value;
            const firstTomorrow = slot.tomorrow && (i === 0 || !slots[i - 1].tomorrow);
            return (
              <Fragment key={`${slot.tomorrow ? "t" : ""}${slot.time}`}>
                {firstTomorrow && (
                  <p role="presentation" aria-hidden className="mt-1.5 border-t px-3 pb-1 pt-2.5 text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground">Tomorrow</p>
                )}
                <div
                  id={`${id}-slot-${i}`}
                  data-index={i}
                  role="option"
                  aria-selected={selected}
                  aria-label={slot.tomorrow ? `${formatTimeLabel(slot.time)} tomorrow` : undefined}
                  onMouseDown={(e) => { e.preventDefault(); pick(slot); }}
                  onMouseEnter={() => setActive(i)}
                  className={cn(
                    "cursor-pointer rounded-lg px-3 py-2 text-sm tabular-nums text-popover-foreground transition-colors",
                    selected ? "bg-primary font-medium text-primary-foreground" : i === active && "bg-muted",
                  )}
                >
                  {formatTimeLabel(slot.time)}
                </div>
              </Fragment>
            );
          })}
        </div>
      </PopoverContent>
    </Popover>
  );
}

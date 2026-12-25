"use client";

import { useEffect, useId, useState } from "react";
import { LocateFixed, Loader2, MapPin, Plane } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { AIRPORTS, airportAddress, airportByCode, searchAirports, type Airport } from "@/lib/airports";
import type { SavedPlace } from "@/lib/api/types";
import { useAddressSearch, type AddressSuggestion } from "./address-input";
import { matchSaved, PlaceIcon, useSavedPlaces } from "./saved-places";
import { placeAt } from "@/lib/reverse-geocode";

const TOKEN = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;
/** Rides are offered only here; the server checks this too. */
const SERVICE_COUNTRY = "US";

/** A pickup: one of the listed airports (`code` set) or any address the rider searched for. */
export type PickupValue = { code?: string; address: string; lat?: number; lng?: number };

/** A picked pickup as booking-draft fields, for a link to /book; nothing while it's only typed. */
export function pickupDraft(v: PickupValue) {
  if (v.lat === undefined || v.lng === undefined) return {};
  return { pickupCode: v.code, pickup: v.address, pickupLat: v.lat, pickupLng: v.lng };
}

type Item = { kind: "here" } | { kind: "saved"; place: SavedPlace } | { kind: "airport"; airport: Airport } | { kind: "address"; suggestion: AddressSuggestion };
const GROUP: Record<Item["kind"], string> = { here: "Near you", saved: "Saved places", airport: "Airports", address: "Addresses" };

/** The device's position, once the person allows it. */
function currentPosition() {
  return new Promise<GeolocationPosition>((resolve, reject) =>
    navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: true, timeout: 12_000, maximumAge: 60_000 }));
}

/** What the box shows for a picked airport. */
const airportLabel = (a: Airport) => `${a.name} (${a.code})`;

/**
 * Pickup (and drop-off) picker. Focusing an empty box lists the rider's saved places
 * and the airports we serve; typing filters them and also searches addresses anywhere
 * in the US (Mapbox), so a ride can start or end at an airport or any address. Typing
 * after a pick clears it, so the coordinates always match the text.
 */
export function PickupInput({ id, value, onChange, placeholder = "Airport or address", invalid, inputClassName, listClassName, locate, label = "Pickup" }: {
  id: string;
  /** Names the list for screen readers. */
  label?: string;
  /** Offer "Use my current location" first (Ride now). */
  locate?: boolean;
  value: PickupValue;
  onChange: (value: PickupValue) => void;
  placeholder?: string;
  invalid?: boolean;
  inputClassName?: string;
  listClassName?: string;
}) {
  const listId = useId();
  // What the rider is typing; null while the box shows the picked pickup.
  const [query, setQuery] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  // The list scrolls without a visible scrollbar, so fade the bottom edge while more is below.
  const [moreBelow, setMoreBelow] = useState(false);
  const typing = query !== null;
  const { items: found, loading, problem, retrieve } = useAddressSearch(query ?? "", typing);

  const saved = matchSaved(useSavedPlaces(), query ?? "");
  const airports = searchAirports(query ?? "");
  // Our own airports are already listed above, so leave Mapbox's copies of them out.
  const addresses = found.filter((s) => !AIRPORTS.some((a) => a.name === s.name));
  const [locating, setLocating] = useState(false);
  const canLocate = !!locate && !!TOKEN && !(query ?? "").trim() && typeof navigator !== "undefined" && "geolocation" in navigator;
  const items: Item[] = [
    ...(canLocate ? [{ kind: "here" as const }] : []),
    ...saved.map((place) => ({ kind: "saved" as const, place })),
    ...airports.map((airport) => ({ kind: "airport" as const, airport })),
    ...addresses.map((suggestion) => ({ kind: "address" as const, suggestion })),
  ];
  const showList = open && items.length > 0;
  const picked = !typing && value.lat !== undefined;
  const airport = airportByCode(value.code);
  const text = query ?? (airport ? airportLabel(airport) : value.address);

  // Keep the keyboard-highlighted option in view, since there's no scrollbar to show where it is.
  useEffect(() => {
    if (active >= 0) document.getElementById(`${listId}-${active}`)?.scrollIntoView({ block: "nearest" });
  }, [active, listId]);

  function measure(el: HTMLUListElement | null) {
    if (el) setMoreBelow(el.scrollTop + el.clientHeight < el.scrollHeight - 4);
  }

  function close() {
    setOpen(false);
    setActive(-1);
  }

  async function locateMe() {
    setLocating(true);
    try {
      const { coords } = await currentPosition();
      const point = { lat: Math.round(coords.latitude * 1e5) / 1e5, lng: Math.round(coords.longitude * 1e5) / 1e5 };
      const place = await placeAt(point, TOKEN!);
      if (place.countryCode && place.countryCode !== SERVICE_COUNTRY) {
        toast.error("Rides are only offered in the United States.");
        return;
      }
      onChange({ code: undefined, address: place.address, ...point });
      setQuery(null);
    } catch (error) {
      const denied = (error as GeolocationPositionError)?.code === 1;
      toast.error(denied ? "Location is off for this site. Allow it in your browser, or type the pickup." : "Couldn't find where you are. Type the pickup instead.");
    } finally {
      setLocating(false);
    }
  }

  async function pick(item: Item) {
    close();
    if (item.kind === "here") return void locateMe();
    if (item.kind === "saved") {
      const { address, lat, lng } = item.place;
      onChange({ code: undefined, address, lat, lng });
      setQuery(null);
      return;
    }
    if (item.kind === "airport") {
      const a = item.airport;
      onChange({ code: a.code, address: airportAddress(a), lat: a.lat, lng: a.lng });
      setQuery(null);
      return;
    }
    const place = await retrieve(item.suggestion);
    if (!place) return;
    onChange({ code: undefined, ...place });
    setQuery(null);
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown" && items.length) {
      e.preventDefault();
      if (!open) setOpen(true);
      setActive((a) => (a + 1) % items.length);
    } else if (e.key === "ArrowUp" && items.length) {
      e.preventDefault();
      if (!open) setOpen(true);
      setActive((a) => (a <= 0 ? items.length - 1 : a - 1));
    } else if (e.key === "Enter" && showList && (active >= 0 || items.length === 1)) {
      e.preventDefault();
      void pick(items[Math.max(active, 0)]);
    } else if (e.key === "Escape") {
      close();
    }
  }

  return (
    <div className="relative w-full">
      <input
        id={id}
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={showList && active >= 0 ? `${listId}-${active}` : undefined}
        aria-invalid={invalid}
        aria-describedby={problem ? `${listId}-problem` : undefined}
        value={text}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
          setActive(-1);
          // The text no longer matches the picked place, so drop it (code and coordinates) until the rider picks again.
          onChange({ address: e.target.value });
        }}
        onKeyDown={onKeyDown}
        onFocus={(e) => { setOpen(true); if (picked) e.currentTarget.select(); }}
        onClick={() => setOpen(true)}
        onBlur={() => setTimeout(close, 150)}
        placeholder={placeholder}
        autoComplete="off"
        className={inputClassName}
      />
      {locating && <span role="status" className="sr-only">Finding your location</span>}
      {(loading || locating) && <Loader2 aria-hidden className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 animate-spin text-muted-foreground" />}
      {problem && <p id={`${listId}-problem`} className="sr-only">{problem}</p>}
      {showList && (
        <ul
          id={listId} role="listbox" aria-label={label}
          ref={measure}
          onScroll={(e) => measure(e.currentTarget)}
          className={cn(
            "absolute left-0 right-0 top-full z-50 mt-1 max-h-80 min-w-[16rem] overflow-y-auto rounded-xl border bg-popover p-1 text-popover-foreground shadow-lg [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
            moreBelow && "[mask-image:linear-gradient(to_bottom,black_80%,transparent)]",
            listClassName,
          )}
        >
          {items.map((item, i) => {
            // Name each group when the list mixes them.
            const groupStart = new Set(items.map((x) => x.kind)).size > 1 && (i === 0 || items[i - 1].kind !== item.kind);
            const option = item.kind === "here" ? (
              <li
                key="here" id={`${listId}-${i}`} role="option" aria-selected={false}
                onMouseDown={(e) => { e.preventDefault(); void pick(item); }}
                onMouseEnter={() => setActive(i)}
                className={cn("flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-left", i === active && "bg-muted")}
              >
                <LocateFixed aria-hidden className="size-4 shrink-0 text-brand-ink" />
                <span className="text-sm font-medium">Use my current location</span>
              </li>
            ) : item.kind === "saved" ? (
              <li
                key={item.place.id} id={`${listId}-${i}`} role="option" aria-selected={false}
                onMouseDown={(e) => { e.preventDefault(); void pick(item); }}
                onMouseEnter={() => setActive(i)}
                className={cn("flex cursor-pointer items-start gap-2.5 rounded-lg px-2.5 py-2 text-left", i === active && "bg-muted")}
              >
                <PlaceIcon label={item.place.label} className="mt-0.5 size-4 shrink-0 text-brand-ink" />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium">{item.place.label}</span>
                  <span className="block truncate text-xs text-muted-foreground">{item.place.address}</span>
                </span>
              </li>
            ) : item.kind === "airport" ? (
              <li
                key={item.airport.code} id={`${listId}-${i}`} role="option" aria-selected={item.airport.code === value.code}
                onMouseDown={(e) => { e.preventDefault(); void pick(item); }}
                onMouseEnter={() => setActive(i)}
                className={cn("flex cursor-pointer items-start gap-2.5 rounded-lg px-2.5 py-2 text-left", i === active && "bg-muted")}
              >
                <Plane aria-hidden className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{item.airport.name}</span>
                  <span className="block truncate text-xs text-muted-foreground">{item.airport.address}</span>
                </span>
                <span className="mt-0.5 shrink-0 font-mono text-xs text-muted-foreground">{item.airport.code}</span>
              </li>
            ) : (
              <li
                key={item.suggestion.id} id={`${listId}-${i}`} role="option" aria-selected={false}
                onMouseDown={(e) => { e.preventDefault(); void pick(item); }}
                onMouseEnter={() => setActive(i)}
                className={cn("flex cursor-pointer items-start gap-2.5 rounded-lg px-2.5 py-2 text-left", i === active && "bg-muted")}
              >
                <MapPin aria-hidden className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium">{item.suggestion.name}</span>
                  {item.suggestion.detail && <span className="block truncate text-xs text-muted-foreground">{item.suggestion.detail}</span>}
                </span>
              </li>
            );
            return groupStart ? [<GroupLabel key={`${item.kind}-label`}>{GROUP[item.kind]}</GroupLabel>, option] : option;
          })}
          {addresses.length > 0 && <li aria-hidden className="px-2.5 pb-1 pt-1.5 text-right text-[10px] text-muted-foreground">Search by Mapbox</li>}
        </ul>
      )}
    </div>
  );
}

function GroupLabel({ children }: { children: React.ReactNode }) {
  return <li role="presentation" aria-hidden className="px-2.5 pb-1 pt-2 text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground first:pt-1">{children}</li>;
}

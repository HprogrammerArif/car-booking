"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Loader2, Pencil, Plane, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { AddressInput, type PlaceValue } from "@/components/booking/address-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AIRPORTS, airportByCode } from "@/lib/airports";
import type { AdminFixedRoute } from "@/lib/api/types";
import { deleteFixedRoute, saveFixedRoute, type Result } from "@/lib/dashboards/actions";
import { money, shortPlace } from "@/lib/format";
import { cn } from "@/lib/utils";

const card = "rounded-2xl bg-card p-5 ring-1 ring-foreground/5";
type Category = { id: string; name: string };

/**
 * Fixed airport prices: the routes, and a form to add or change one. A route
 * runs from an airport to an area (a place and how far around it counts);
 * each class with a price gets that fare, the others keep distance pricing.
 */
export function FixedRoutesForm({ routes, categories }: { routes: AdminFixedRoute[]; categories: Category[] }) {
  // null: the list; "new" or a route id: the form.
  const [editing, setEditing] = useState<string | null>(null);
  const router = useRouter();
  const [pending, start] = useTransition();

  function remove(r: AdminFixedRoute) {
    if (!confirm(`Delete "${r.name}"? Rides on it go back to normal pricing.`)) return;
    start(async () => {
      const res = await deleteFixedRoute(r.id);
      if (!res.ok) return void toast.error(res.error);
      toast.success("Route deleted");
      router.refresh();
    });
  }

  if (editing) {
    return (
      <RouteForm
        route={editing === "new" ? undefined : routes.find((r) => r.id === editing)}
        categories={categories}
        onDone={() => setEditing(null)}
      />
    );
  }

  return (
    <section className={card}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-[15px] font-semibold tracking-tight">Routes</h2>
          <p className="mt-1 text-sm text-muted-foreground">Shown on the homepage under &ldquo;Fixed airport prices&rdquo;. New prices apply to new quotes; booked rides keep their price.</p>
        </div>
        <Button onClick={() => setEditing("new")}><Plus aria-hidden className="size-4" />Add a route</Button>
      </div>
      {routes.length === 0 ? (
        <p className="mt-5 rounded-xl bg-muted/60 p-4 text-sm text-muted-foreground">No fixed prices yet. Every ride is priced by distance. Add a popular route, such as LAX to Santa Monica, to show riders a set price.</p>
      ) : (
        <ul className="mt-4 divide-y">
          {routes.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3">
              <div className="min-w-[12rem] flex-1">
                <p className="flex items-center gap-2 text-sm font-medium">
                  <Plane aria-hidden className="size-3.5 text-muted-foreground" />{r.name}
                  {!r.active && <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-normal text-muted-foreground">Off</span>}
                </p>
                <p className="text-xs text-muted-foreground">
                  {categories.filter((c) => r.pricesCents[c.id]).map((c) => `${c.name} ${money(r.pricesCents[c.id])}`).join(" · ")}
                  {` · within ${r.areaRadiusKm} km of ${r.areaName}${r.bothWays ? " · both ways" : " · from the airport only"}`}
                </p>
              </div>
              <div className="ml-auto flex gap-2">
                <Button variant="outline" size="sm" onClick={() => setEditing(r.id)}><Pencil aria-hidden className="size-3.5" />Edit</Button>
                <Button variant="outline" size="sm" disabled={pending} onClick={() => remove(r)} aria-label={`Delete ${r.name}`}><Trash2 aria-hidden className="size-3.5" /></Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function RouteForm({ route, categories, onDone }: { route?: AdminFixedRoute; categories: Category[]; onDone: () => void }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  const [airport, setAirport] = useState(route?.airportCode ?? AIRPORTS[0].code);
  const [area, setArea] = useState<PlaceValue>(route ? { address: route.areaName, lat: route.areaLat, lng: route.areaLng } : { address: "" });
  const [areaName, setAreaName] = useState(route?.areaName ?? "");
  const [radius, setRadius] = useState(String(route?.areaRadiusKm ?? 5));
  const [name, setName] = useState(route?.name ?? "");
  const [prices, setPrices] = useState<Record<string, string>>(
    Object.fromEntries(categories.map((c) => [c.id, route?.pricesCents[c.id] ? (route.pricesCents[c.id] / 100).toFixed(2) : ""])),
  );
  const [bothWays, setBothWays] = useState(route?.bothWays ?? true);
  const [active, setActive] = useState(route?.active ?? true);

  // Picking a place fills in a short area name, and a route name if none was typed.
  function pickArea(v: PlaceValue) {
    setArea(v);
    if (v.lat === undefined) return;
    const short = shortPlace(v.address);
    setAreaName(short);
    if (!name.trim()) setName(`${airport} to ${short}`);
  }

  function save(e: React.FormEvent) {
    e.preventDefault();
    const at = airportByCode(airport)!;
    setError(undefined);
    start(async () => {
      const res: Result = await saveFixedRoute(route?.id ?? null, {
        name, airportCode: at.code, airportLat: at.lat, airportLng: at.lng,
        areaName: areaName || shortPlace(area.address), areaLat: area.lat, areaLng: area.lng, areaRadiusKm: radius,
        prices, bothWays, active,
      });
      if (!res.ok) { toast.error(res.error); return setError(res.error); }
      toast.success(route ? "Route saved" : "Route added");
      router.refresh();
      onDone();
    });
  }

  return (
    <section className={card}>
      <h2 className="text-[15px] font-semibold tracking-tight">{route ? `Edit ${route.name}` : "Add a fixed price"}</h2>
      <form onSubmit={save} className="mt-4 space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="fr-airport">Airport</Label>
            <select id="fr-airport" value={airport} onChange={(e) => setAirport(e.target.value)} className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm">
              {AIRPORTS.map((a) => <option key={a.code} value={a.code}>{a.code} · {a.name}</option>)}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="fr-area">Destination area</Label>
            <AddressInput id="fr-area" value={area} onChange={pickArea} placeholder="e.g. Santa Monica" inputClassName="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm outline-none" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="fr-radius">Counts within</Label>
            <div className="flex items-center gap-2">
              <Input id="fr-radius" type="number" inputMode="decimal" min={0.3} max={50} step={0.1} value={radius} onChange={(e) => setRadius(e.target.value)} className="h-10 w-24" />
              <span className="text-sm text-muted-foreground">km of that place</span>
            </div>
            <p className="text-xs text-muted-foreground">A drop-off (or pickup, both ways) this close gets the fixed price. Use about 5 km for a city or neighbourhood, 1 km for a hotel.</p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="fr-name">Name riders see</Label>
            <Input id="fr-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="LAX to Santa Monica" className="h-10" />
            <div className="space-y-1.5 pt-1">
              <Label htmlFor="fr-area-name">Area name</Label>
              <Input id="fr-area-name" value={areaName} onChange={(e) => setAreaName(e.target.value)} placeholder="Santa Monica" className="h-10" />
            </div>
          </div>
        </div>

        <fieldset className="space-y-2">
          <legend className="text-sm font-medium">Fixed price per vehicle class</legend>
          <p className="text-xs text-muted-foreground">Leave a class blank to keep its normal distance price on this route.</p>
          <div className="grid gap-2 sm:grid-cols-3">
            {categories.map((c) => (
              <label key={c.id} className="flex items-center justify-between gap-2 rounded-lg border border-input px-3 py-1.5 text-sm">
                <span>{c.name}</span>
                <span className="flex items-center gap-1 text-muted-foreground">$
                  <Input type="number" inputMode="decimal" min={1} step={0.01} value={prices[c.id] ?? ""} onChange={(e) => setPrices((p) => ({ ...p, [c.id]: e.target.value }))} className="h-8 w-24" aria-label={`${c.name} price`} />
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <Toggle checked={bothWays} onChange={setBothWays} label="Both ways" text={bothWays ? "Also from the area to the airport." : "Only from the airport to the area."} />
        <Toggle checked={active} onChange={setActive} label="Active" text={active ? "Riders get this price and see it on the homepage." : "Off: rides here are priced by distance."} />

        {error && <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
        <div className="flex gap-2">
          <Button type="submit" disabled={pending}>{pending && <Loader2 aria-hidden className="size-4 animate-spin" />}{route ? "Save" : "Add route"}</Button>
          <Button type="button" variant="outline" onClick={onDone} disabled={pending}>Cancel</Button>
        </div>
      </form>
    </section>
  );
}

function Toggle({ checked, onChange, label, text }: { checked: boolean; onChange: (v: boolean) => void; label: string; text: string }) {
  return (
    <label className="flex cursor-pointer items-start gap-3">
      <button
        type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)}
        className={cn("relative mt-0.5 h-6 w-11 shrink-0 rounded-full transition-colors", checked ? "bg-primary" : "bg-muted-foreground/30")}
      >
        <span className={cn("absolute top-0.5 left-0.5 size-5 rounded-full bg-white shadow transition-transform", checked && "translate-x-5")} />
      </button>
      <span className="text-sm"><span className="font-medium">{label}</span><span className="block text-muted-foreground">{text}</span></span>
    </label>
  );
}

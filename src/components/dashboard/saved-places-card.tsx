"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { AddressInput, type PlaceValue } from "@/components/booking/address-input";
import { PlaceIcon } from "@/components/booking/saved-places";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { removePlace, savePlace } from "@/lib/auth/account-actions";
import type { SavedPlace } from "@/lib/api/types";
import { cn } from "@/lib/utils";

const MAX_PLACES = 10;
const PRESETS = ["Home", "Work"] as const;

/** Riders: addresses saved under a name, offered first when booking. */
export function SavedPlacesCard({ places }: { places: SavedPlace[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  const [removing, setRemoving] = useState<string>();
  // The name: Home or Work, or "" while typing another name.
  const [preset, setPreset] = useState<string>(() => PRESETS.find((p) => !places.some((s) => s.label === p)) ?? "");
  const [custom, setCustom] = useState("");
  const [place, setPlace] = useState<PlaceValue>({ address: "" });
  const label = preset || custom;
  const replaces = places.some((p) => p.label.toLowerCase() === label.trim().toLowerCase());
  const full = places.length >= MAX_PLACES && !replaces;

  function save(e: React.FormEvent) {
    e.preventDefault();
    setError(undefined);
    start(async () => {
      const res = await savePlace({ label, address: place.address, lat: place.lat, lng: place.lng });
      if (!res.ok) { toast.error(res.error); return setError(res.error); }
      toast.success(`${label.trim()} saved`);
      setPlace({ address: "" });
      setCustom("");
      router.refresh();
    });
  }

  function remove(p: SavedPlace) {
    setRemoving(p.id);
    start(async () => {
      const res = await removePlace(p.id);
      setRemoving(undefined);
      if (!res.ok) { toast.error(res.error); return; }
      toast.success(`${p.label} removed`);
      router.refresh();
    });
  }

  return (
    <section className="rounded-2xl bg-card p-5 ring-1 ring-foreground/5">
      <h2 className="text-[15px] font-semibold tracking-tight">Saved places</h2>
      <p className="mt-1 text-sm text-muted-foreground">Pick them in one tap when you book a ride.</p>

      {places.length > 0 && (
        <ul className="mt-4 divide-y rounded-xl border">
          {places.map((p) => (
            <li key={p.id} className="flex items-center gap-3 px-3 py-2.5">
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-muted"><PlaceIcon label={p.label} className="size-4" /></span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{p.label}</span>
                <span className="block truncate text-xs text-muted-foreground">{p.address}</span>
              </span>
              <Button type="button" variant="ghost" size="icon" aria-label={`Remove ${p.label}`} disabled={pending} onClick={() => remove(p)}>
                {removing === p.id ? <Loader2 aria-hidden className="size-4 animate-spin" /> : <Trash2 aria-hidden className="size-4" />}
              </Button>
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={save} className="mt-4 space-y-3">
        <fieldset className="space-y-1.5">
          <legend className="text-sm font-medium">Save as</legend>
          <div className="flex flex-wrap gap-2">
            {[...PRESETS, ""].map((p) => (
              <button
                key={p || "other"} type="button" aria-pressed={preset === p} onClick={() => setPreset(p)}
                className={cn(
                  "inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  preset === p ? "border-foreground bg-foreground text-background" : "hover:bg-muted",
                )}
              >
                <PlaceIcon label={p} className="size-3.5" />{p || "Other"}
              </button>
            ))}
          </div>
        </fieldset>
        {preset === "" && (
          <div className="space-y-1.5">
            <Label htmlFor="place-name">Name</Label>
            <Input id="place-name" value={custom} onChange={(e) => setCustom(e.target.value)} maxLength={40} placeholder="e.g. Gym, Mom's place, LAX" className="h-9" />
          </div>
        )}
        <div className="space-y-1.5">
          <Label htmlFor="place-address">Address</Label>
          <AddressInput id="place-address" value={place} onChange={setPlace} placeholder="Search for an address" inputClassName="h-9 w-full rounded-lg border border-input bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring" />
        </div>
        <div className="flex flex-wrap items-center gap-3 pt-1">
          <Button type="submit" disabled={pending || full || !label.trim() || place.lat === undefined}>
            {pending && !removing && <Loader2 aria-hidden className="size-4 animate-spin" />}
            {replaces ? `Replace ${label.trim()}` : "Save place"}
          </Button>
          {full && <p className="text-sm text-muted-foreground">You can save up to {MAX_PLACES} places. Remove one to add another.</p>}
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        </div>
      </form>
    </section>
  );
}

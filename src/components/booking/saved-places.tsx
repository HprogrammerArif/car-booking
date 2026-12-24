"use client";

import { createContext, useContext } from "react";
import { BriefcaseBusiness, House, Star } from "lucide-react";
import type { SavedPlace } from "@/lib/api/types";

/** The signed-in rider's saved places; empty for everyone else (and on the homepage). */
const SavedPlacesContext = createContext<SavedPlace[]>([]);

export function SavedPlacesProvider({ places, children }: { places: SavedPlace[]; children: React.ReactNode }) {
  return <SavedPlacesContext value={places}>{children}</SavedPlacesContext>;
}

export const useSavedPlaces = () => useContext(SavedPlacesContext);

/** Saved places that match what the rider typed (all of them while the box is empty). */
export function matchSaved(places: SavedPlace[], query: string) {
  const q = query.trim().toLowerCase();
  return q ? places.filter((p) => p.label.toLowerCase().includes(q) || p.address.toLowerCase().includes(q)) : places;
}

export function PlaceIcon({ label, className }: { label: string; className?: string }) {
  const name = label.trim().toLowerCase();
  const Icon = name === "home" ? House : name === "work" ? BriefcaseBusiness : Star;
  return <Icon aria-hidden className={className} />;
}

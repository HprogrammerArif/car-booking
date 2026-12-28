"use client";

import "mapbox-gl/dist/mapbox-gl.css";
import { useEffect, useRef, useState } from "react";
import type { GeoJSONSource, LngLatBoundsLike, Map as MapboxMap, MapMouseEvent, Marker } from "mapbox-gl";
import { useTheme } from "next-themes";
import { Hand, Loader2, MapPinOff, X } from "lucide-react";
import { MapPlaceholder } from "@/components/common/map-placeholder";
import { placeAt } from "@/lib/reverse-geocode";
import { mapRouteColors } from "@/lib/accent";
import { cn } from "@/lib/utils";
import { useRideUpdate } from "./ride-update";

const TOKEN = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;
/** The lower 48, shown before any place is chosen. */
/** Room around the route, with extra on the right for the zoom buttons. */
const PADDING = { top: 56, bottom: 48, left: 48, right: 72 };
const US_BOUNDS: [[number, number], [number, number]] = [[-124.8, 24.5], [-66.9, 49.4]];

type Pt = { lat: number; lng: number };
type Mapbox = typeof import("mapbox-gl").default;
export type DroppedPlace = { address: string; lat: number; lng: number };

const styleFor = (dark: boolean) => `mapbox://styles/mapbox/${dark ? "dark-v11" : "light-v11"}`;

function boundsOf(points: [number, number][]): [[number, number], [number, number]] {
  const lngs = points.map((p) => p[0]);
  const lats = points.map((p) => p[1]);
  return [[Math.min(...lngs), Math.min(...lats)], [Math.max(...lngs), Math.max(...lats)]];
}

/** Same route or not, by content: each re-quote sends a new array for the same path. */
const routeKey = (g: [number, number][] | undefined) =>
  g && g.length >= 2 ? `${g.length}:${g[0].join(",")}:${g[g.length - 1].join(",")}` : "";

const lineData = (geometry: [number, number][] | undefined) => ({
  type: "FeatureCollection" as const,
  features: geometry && geometry.length >= 2
    ? [{ type: "Feature" as const, properties: {}, geometry: { type: "LineString" as const, coordinates: geometry } }]
    : [],
});

/** What the map should frame: the route, else the chosen places, else the US. */
function viewFor(geometry: [number, number][] | undefined, points: Pt[]): { bounds: LngLatBoundsLike } | { center: [number, number]; zoom: number } {
  if (geometry && geometry.length >= 2) return { bounds: boundsOf(geometry) };
  if (points.length >= 2) return { bounds: boundsOf(points.map((p) => [p.lng, p.lat])) };
  if (points.length === 1) return { center: [points[0].lng, points[0].lat], zoom: 10 };
  return { bounds: US_BOUNDS };
}

function pin(kind: "pickup" | "destination" | "stop") {
  const el = document.createElement("div");
  el.className = {
    pickup: "size-4 rounded-full border-[3px] border-white bg-neutral-900 shadow-md",
    destination: "size-4 rounded-sm border-[3px] border-neutral-900 bg-primary shadow-md",
    stop: "size-2.5 rounded-full border-2 border-neutral-900 bg-white",
  }[kind];
  return el;
}

/** The draggable drop-off pin: a 40px grab area around a 24px dot, so it's easy to catch on a phone. */
function dragPin() {
  const el = document.createElement("div");
  el.className = "grid size-10 cursor-grab place-items-center active:cursor-grabbing";
  el.title = "Drag to change your drop-off";
  const dot = document.createElement("div");
  dot.className = "size-6 rounded-full border-[3px] border-neutral-900 bg-primary shadow-lg ring-4 ring-primary/30 transition-[transform,box-shadow] duration-150";
  el.append(dot);
  return { el, dot };
}

const LIFTED = ["scale-125", "-translate-y-1.5", "shadow-2xl", "ring-8"];

/** The driver's car: an arrow that turns with the heading, or a dot when the phone doesn't know it. */
function carPin() {
  const el = document.createElement("div");
  el.className = "grid size-9 place-items-center rounded-full border-[3px] border-white bg-neutral-900 shadow-lg";
  el.setAttribute("aria-label", "Your driver");
  el.innerHTML = `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" style="transition:transform .6s ease-out"><path d="M12 2.5 5 20l7-3.4 7 3.4z" fill="${mapRouteColors().line}"/></svg><span style="display:none" class="size-2.5 rounded-full bg-primary"></span>`;
  return el;
}

function turn(el: HTMLElement, heading: number | null | undefined) {
  const arrow = el.querySelector("svg");
  const dot = el.querySelector("span");
  if (!arrow || !dot) return;
  const known = typeof heading === "number";
  arrow.style.display = known ? "" : "none";
  dot.style.display = known ? "none" : "";
  if (known) arrow.style.transform = `rotate(${heading}deg)`;
}

/** Glides a marker to a point instead of jumping there. */
function glide(marker: Marker, to: Pt, ms = 350) {
  const from = marker.getLngLat();
  const start = performance.now();
  const step = (now: number) => {
    const t = Math.min(1, (now - start) / ms);
    const e = 1 - (1 - t) ** 3;
    marker.setLngLat([from.lng + (to.lng - from.lng) * e, from.lat + (to.lat - from.lat) * e]);
    if (t < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/** Rides are offered only here; the server checks this too. */
const SERVICE_COUNTRY = "US";

type MapProps = {
  geometry?: [number, number][];
  pickup?: Pt;
  destination?: Pt;
  via?: Pt[];
  /** Let the rider drag the drop-off pin, or tap the map, to move it. */
  editable?: boolean;
  estimated?: boolean;
  /** Called with a new drop-off. Without it, the ride in the URL is updated and re-priced. */
  onDestinationChange?: (place: DroppedPlace) => void;
  /** The driver on their way: a car that glides as they move. */
  driver?: Pt & { heading?: number | null };
};

/**
 * A Mapbox map of the ride: pickup, drop-off and the driving route once there
 * is one. When `editable`, the rider can drag the drop-off pin or tap the map to
 * choose a new drop-off inside the US.
 */
export function RouteMap(props: MapProps) {
  if (!TOKEN) return <MapPlaceholder />;
  return <LiveMap {...props} token={TOKEN} />;
}

function LiveMap({ geometry, pickup, destination, via = [], editable = false, estimated = false, onDestinationChange, driver, token }: MapProps & { token: string }) {
  const ride = useRideUpdate();
  const { resolvedTheme } = useTheme();
  const box = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapboxMap | null>(null);
  const glRef = useRef<Mapbox | null>(null);
  const markers = useRef<Marker[]>([]);
  const endRef = useRef<Marker | null>(null);
  const carRef = useRef<Marker | null>(null);
  const darkStyle = useRef(false);
  const [ready, setReady] = useState(false);
  const [looking, setLooking] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [outside, setOutside] = useState(false);
  // The "outside the US" banner hides itself after a few seconds.
  useEffect(() => {
    if (!outside) return;
    const timer = setTimeout(() => setOutside(false), 6000);
    return () => clearTimeout(timer);
  }, [outside]);

  // Read by the map's own event handlers; kept in refs so a re-render while
  // the price loads doesn't rebuild the markers and snap the pin back.
  const latest = useRef({ ride, via, geometry, estimated, destination, onDestinationChange, editable, points: [] as Pt[] });
  const points = [pickup, destination, driver].filter((p): p is Pt => !!p);
  useEffect(() => {
    latest.current = { ride, via, geometry, estimated, destination, onDestinationChange, editable, points };
  });
  const viaKey = via.map((s) => `${s.lat},${s.lng}`).join(";");

  /** Looks up the address at a point and, if it's in the US, makes it the drop-off. */
  const choose = useRef(async (point: Pt) => {
    const rounded = { lat: Math.round(point.lat * 1e5) / 1e5, lng: Math.round(point.lng * 1e5) / 1e5 };
    setOutside(false);
    setLooking(true);
    const place = await placeAt(rounded, token);
    setLooking(false);
    const { destination: was, onDestinationChange: onChange, ride: r } = latest.current;
    if (place.countryCode !== SERVICE_COUNTRY) {
      // Outside the US (or in open water): send the pin back where it was.
      const end = endRef.current;
      if (end && was) glide(end, was);
      else if (end && !was) end.remove();
      setOutside(true);
      return;
    }
    if (onChange) onChange({ address: place.address, ...rounded });
    else r?.update({ destination: place.address, destinationLat: String(rounded.lat), destinationLng: String(rounded.lng), via: null });
  });

  // Create the map once.
  useEffect(() => {
    let map: MapboxMap | undefined;
    let cancelled = false;
    import("mapbox-gl").then(({ default: mapboxgl }) => {
      if (cancelled || !box.current) return;
      mapboxgl.accessToken = token;
      glRef.current = mapboxgl;
      darkStyle.current = document.documentElement.classList.contains("dark");
      const { geometry: g, points: pts } = latest.current;
      const view = viewFor(g, pts);
      map = new mapboxgl.Map({
        container: box.current,
        style: styleFor(darkStyle.current),
        // On phones one finger scrolls the page and two move the map, so the map never traps scrolling.
        cooperativeGestures: true,
        ...("bounds" in view ? { bounds: view.bounds, fitBoundsOptions: { padding: PADDING } } : view),
      });
      mapRef.current = map;
      map.addControl(new mapboxgl.NavigationControl({ showCompass: false }), "top-right");
      // Tap anywhere to put the drop-off there.
      map.on("click", (e: MapMouseEvent) => {
        if (!latest.current.editable) return;
        const at = { lat: e.lngLat.lat, lng: e.lngLat.lng };
        const end = endRef.current;
        if (end) glide(end, at, 200);
        void choose.current(at);
      });
      // Runs on first load and again after a theme change swaps the style.
      map.on("style.load", () => {
        const m = map!;
        m.addSource("route", { type: "geojson", data: lineData(latest.current.geometry) });
        m.addLayer({ id: "route-casing", type: "line", source: "route", layout: { "line-join": "round", "line-cap": "round" }, paint: { "line-color": mapRouteColors().casing, "line-width": 8 } });
        m.addLayer({ id: "route-line", type: "line", source: "route", layout: { "line-join": "round", "line-cap": "round" }, paint: { "line-color": mapRouteColors().line, "line-width": 5 } });
        if (latest.current.estimated) m.setPaintProperty("route-line", "line-dasharray", [1, 2]);
        setReady(true);
      });
    });
    return () => {
      cancelled = true;
      map?.remove();
      mapRef.current = null;
    };
  }, [token]);

  // Follow the theme.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready || !resolvedTheme) return;
    const dark = resolvedTheme === "dark";
    if (dark === darkStyle.current) return;
    darkStyle.current = dark;
    setReady(false);
    map.setStyle(styleFor(dark));
  }, [resolvedTheme, ready]);

  // Redraw the line when a different route arrives.
  const lineKey = routeKey(geometry);
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    (map.getSource("route") as GeoJSONSource | undefined)?.setData(lineData(latest.current.geometry));
    // A straight-line estimate is drawn dashed, so it isn't mistaken for the road route.
    map.setPaintProperty("route-line", "line-dasharray", estimated ? [1, 2] : undefined);
  }, [lineKey, estimated, ready]);

  // Frame the new route, or the places chosen so far, when they change.
  const hasRoute = !!geometry && geometry.length >= 2;
  const frameKey = hasRoute ? lineKey : points.map((p) => `${p.lat},${p.lng}`).join(";");
  const framed = useRef(frameKey);
  useEffect(() => {
    const map = mapRef.current;
    if (!map || framed.current === frameKey) return;
    framed.current = frameKey;
    const view = viewFor(latest.current.geometry, latest.current.points);
    if ("bounds" in view) map.fitBounds(view.bounds, { padding: PADDING, duration: 700 });
    else map.flyTo({ ...view, duration: 900 });
  }, [frameKey]);

  // Pickup, destination and any stops.
  useEffect(() => {
    const map = mapRef.current;
    const gl = glRef.current;
    if (!map || !gl || !ready) return;
    markers.current.forEach((m) => m.remove());
    endRef.current?.remove();
    endRef.current = null;
    const next: Marker[] = [];
    if (pickup) next.push(new gl.Marker({ element: pin("pickup") }).setLngLat([pickup.lng, pickup.lat]).addTo(map));
    latest.current.via.forEach((s) => next.push(new gl.Marker({ element: pin("stop") }).setLngLat([s.lng, s.lat]).addTo(map)));
    if (destination && !editable) {
      next.push(new gl.Marker({ element: pin("destination") }).setLngLat([destination.lng, destination.lat]).addTo(map));
    }
    if (destination && editable) {
      const { el, dot } = dragPin();
      const end = new gl.Marker({ element: el, draggable: true }).setLngLat([destination.lng, destination.lat]).addTo(map);
      end.on("dragstart", () => {
        setOutside(false);
        setDragging(true);
        dot.classList.add(...LIFTED);
        map.getCanvas().style.cursor = "grabbing";
      });
      end.on("dragend", () => {
        setDragging(false);
        dot.classList.remove(...LIFTED);
        map.getCanvas().style.cursor = "";
        // A little bounce as the pin lands.
        dot.animate([{ transform: "scale(1.25) translateY(-6px)" }, { transform: "scale(0.9)" }, { transform: "scale(1)" }], { duration: 260, easing: "ease-out" });
        const at = end.getLngLat();
        void choose.current({ lat: at.lat, lng: at.lng });
      });
      endRef.current = end;
    }
    markers.current = next;
  }, [ready, pickup?.lat, pickup?.lng, destination?.lat, destination?.lng, viaKey, editable]); // eslint-disable-line react-hooks/exhaustive-deps -- keyed on the coordinates

  // The driver's car: placed once, then glides to each new position.
  useEffect(() => {
    const map = mapRef.current;
    const gl = glRef.current;
    if (!map || !gl || !ready) return;
    if (!driver) {
      carRef.current?.remove();
      carRef.current = null;
      return;
    }
    if (!carRef.current) carRef.current = new gl.Marker({ element: carPin() }).setLngLat([driver.lng, driver.lat]).addTo(map);
    else glide(carRef.current, driver, 1200);
    turn(carRef.current.getElement(), driver.heading);
  }, [ready, driver?.lat, driver?.lng, driver?.heading]); // eslint-disable-line react-hooks/exhaustive-deps -- keyed on the coordinates
  useEffect(() => () => { carRef.current?.remove(); carRef.current = null; }, []);

  // Passenger or bag changes re-price but keep the route, so the map stays put.
  const busy = looking || (ride?.routePending ?? false);
  return (
    <div className="space-y-2">
      <div className={cn("relative aspect-[4/3] w-full overflow-hidden rounded-2xl border bg-muted transition-shadow", outside && "border-destructive ring-2 ring-destructive/40")}>
        {/* Sized with h-full, not absolute: mapbox-gl's CSS sets the map container to position: relative. */}
        <div ref={box} className="h-full w-full" role="region" aria-label="Route map" />
        {outside && (
          <div role="alert" className="absolute left-3 right-14 top-3 flex items-start gap-3 rounded-xl bg-destructive px-4 py-3 text-sm text-white shadow-lg animate-in fade-in-0 zoom-in-95 slide-in-from-top-2 duration-200">
            <MapPinOff className="mt-0.5 size-5 shrink-0" aria-hidden />
            <div className="flex-1">
              <p className="font-semibold">Outside our service area</p>
              <p className="text-white/90">We only offer rides within the United States. Drop the pin inside the US.</p>
            </div>
            <button type="button" onClick={() => setOutside(false)} aria-label="Dismiss" className="-mr-1 grid size-7 shrink-0 place-items-center rounded-full hover:bg-white/15">
              <X className="size-4" />
            </button>
          </div>
        )}
        {!outside && (dragging || busy) && (
          <span className="pointer-events-none absolute left-1/2 top-3 flex -translate-x-1/2 items-center gap-1.5 whitespace-nowrap rounded-full bg-background/95 px-3 py-1.5 text-xs font-medium shadow animate-in fade-in-0 slide-in-from-top-1">
            {dragging ? <Hand className="size-3.5" /> : <Loader2 className="size-3.5 animate-spin" />}
            {dragging ? "Release to set your drop-off" : looking ? "Finding the address…" : "Updating route and price…"}
          </span>
        )}
        {editable && !destination && !busy && !outside && (
          <span className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-background/95 px-3 py-1.5 text-xs font-medium shadow">
            Tap the map to set your drop-off
          </span>
        )}
      </div>
      {estimated && hasRoute && (
        <p role="status" className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs">
          Couldn&apos;t load the road route, so this is a straight-line estimate{ride ? " and the price may change" : ""}.
          {ride && (
            <button type="button" onClick={ride.retry} disabled={busy} className="font-medium underline underline-offset-4 disabled:opacity-50">
              Try again
            </button>
          )}
        </p>
      )}
      {editable && <p className="text-xs text-muted-foreground">Drag the drop-off pin, or tap the map, to set your drop-off anywhere in the US.{ride ? " The route and prices update to match." : ""}</p>}
    </div>
  );
}

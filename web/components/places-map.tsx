"use client";

import "leaflet/dist/leaflet.css";
import { useEffect, useRef, useState } from "react";
import type * as LeafletModule from "leaflet";
import type { DivIcon, LayerGroup, Map as LeafletMap, Marker } from "leaflet";
import { LocateFixed } from "lucide-react";
import { BASE_PATH } from "@/lib/base-path";
import { cn } from "@/lib/utils";

type Leaflet = typeof LeafletModule;

/** `label` is the number on the pin: use the same number next to the place on the list. */
export type MapPoint = {
  slug: string;
  name: string;
  lat: number;
  lng: number;
  label: string;
  image?: string;
  muted?: boolean;
};

const KRAKOW: [number, number] = [50.0614, 19.9366];
/** Pins closer than this on screen cover each other's numbers (a pin is 30 px wide). */
const PIN_GAP_PX = 28;

function pinIcon(L: Leaflet, point: MapPoint, selected: boolean): DivIcon {
  const pin = document.createElement("span");
  pin.className = cn("pin", point.muted && "pin-muted", selected && "pin-selected");
  pin.textContent = point.label;
  return L.divIcon({ className: "pin-wrap", html: pin, iconSize: [30, 30], iconAnchor: [15, 15], popupAnchor: [0, -18] });
}

/** Zoomed out further than this, the streets of the centre cannot be told apart. */
const MIN_OVERVIEW_ZOOM = 13;

/**
 * The half of the points nearest to their middle. The first view is fitted to them when the whole list would
 * need a view from too far away (Tyniec is 11 km from the centre). The rest starts outside the view and is reached by panning.
 */
// ponytail: the median point and the median distance, no clustering.
function coreOf(path: [number, number][]): [number, number][] {
  const median = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];
  const center = [median(path.map((p) => p[0])), median(path.map((p) => p[1]))];
  // 0.64 = cos(50°): at Krakow's latitude a degree of longitude is that much shorter than a degree of latitude.
  const distance = (p: [number, number]) => Math.hypot(p[0] - center[0], (p[1] - center[1]) * 0.64);
  const limit = median(path.map(distance));
  return path.filter((p) => distance(p) <= limit);
}

/** Photo and a link to the place page. Built only when the popup opens, so photos are not all downloaded up front. */
function popupContent(point: MapPoint): HTMLElement {
  const box = document.createElement("div");
  if (point.image) {
    const img = document.createElement("img");
    // Local photos go through the Next image optimizer to get a small file.
    const local = `${BASE_PATH}${point.image}`;
    img.src = point.image.startsWith("/") ? `${BASE_PATH}/_next/image?url=${encodeURIComponent(local)}&w=640&q=75` : point.image;
    img.alt = "";
    img.width = 220;
    img.height = 140;
    box.append(img);
  }
  const link = document.createElement("a");
  link.href = `${BASE_PATH}/miejsca/${point.slug}`;
  link.textContent = point.name;
  box.append(link);
  return box;
}

/**
 * The only map component in the app: OpenStreetMap tiles with numbered pins.
 *
 * - `points` must be a stable array (from the server or `useMemo`): when it changes, pins are redrawn and the view refits.
 * - `route` joins the points in order with a dashed line.
 * - `selected` enlarges one pin and keeps it in view. `onSelect` is called when a pin is clicked.
 * - `popups`: clicking a pin shows the photo and a link (default). Turn off when a list next to the map shows the place.
 * - `scrollPage`: on touch screens a finger on the map scrolls the page instead of moving the map. For a small map
 *   in the middle of a long page; zooming with the buttons and with two fingers still works.
 */
export function PlacesMap({
  points,
  route = false,
  selected = null,
  onSelect,
  popups = true,
  scrollPage = false,
  declutter = false,
  coverTop = 0,
  coverBottom = 0,
  className,
  locateClassName = "top-3 right-3",
}: {
  points: MapPoint[];
  route?: boolean;
  selected?: string | null;
  onSelect?: (slug: string) => void;
  popups?: boolean;
  scrollPage?: boolean;
  /** For a map with many pins: a pin that would cover another one is drawn as a dot until the map is zoomed in. */
  declutter?: boolean;
  /** Pixels at the top and bottom of the map covered by panels lying on it. The first view keeps the pins out from under them. */
  coverTop?: number;
  coverBottom?: number;
  className?: string;
  locateClassName?: string;
}) {
  const container = useRef<HTMLDivElement>(null);
  const leaflet = useRef<Leaflet | null>(null);
  const map = useRef<LeafletMap | null>(null);
  const layer = useRef<LayerGroup | null>(null);
  const markers = useRef(new Map<string, Marker>());
  const highlighted = useRef<string | null>(null);
  const selectedRef = useRef(selected);
  const tidyRef = useRef<(() => void) | null>(null);
  const me = useRef<Marker | null>(null);
  const onSelectRef = useRef(onSelect);
  const [ready, setReady] = useState(false);
  const [canLocate, setCanLocate] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    onSelectRef.current = onSelect;
  });

  // Leaflet touches `window`, so it is loaded in the browser only.
  useEffect(() => {
    let cancelled = false;
    import("leaflet").then((L) => {
      if (cancelled || !container.current) return;
      leaflet.current = L;
      const dragging = !(scrollPage && window.matchMedia("(pointer: coarse)").matches);
      // The mouse wheel over the map zooms the map (Leaflet's default), it does not scroll the page.
      map.current = L.map(container.current, { dragging }).setView(KRAKOW, 13);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        maxZoom: 19,
      }).addTo(map.current);
      layer.current = L.layerGroup().addTo(map.current);
      // Geolocation works only over HTTPS (or localhost). Without it the button is not shown at all.
      setCanLocate(window.isSecureContext && "geolocation" in navigator);
      setReady(true);
    });
    // The map is sometimes shown after being hidden (list/map switch): Leaflet has to remeasure.
    const observer = new ResizeObserver(() => map.current?.invalidateSize());
    if (container.current) observer.observe(container.current);
    return () => {
      cancelled = true;
      observer.disconnect();
      map.current?.remove();
      map.current = null;
    };
  }, []);

  useEffect(() => {
    const L = leaflet.current;
    if (!ready || !L || !map.current || !layer.current) return;
    layer.current.clearLayers();
    markers.current.clear();
    highlighted.current = null;
    for (const point of points) {
      const marker = L.marker([point.lat, point.lng], { icon: pinIcon(L, point, false), title: point.name, alt: point.name });
      if (popups) marker.bindPopup(() => popupContent(point));
      marker.on("click", () => onSelectRef.current?.(point.slug));
      marker.addTo(layer.current);
      markers.current.set(point.slug, marker);
    }
    const path = points.map((p): [number, number] => [p.lat, p.lng]);
    // ponytail: straight lines between stops, not real walking paths.
    if (route && path.length > 1) L.polyline(path, { className: "route-line", interactive: false }).addTo(layer.current);
    const margin = 48;
    const topLeft = L.point(margin, margin + coverTop);
    const bottomRight = L.point(margin, margin + coverBottom);
    const fitsAll = () => map.current!.getBoundsZoom(L.latLngBounds(path), false, topLeft.add(bottomRight)) >= MIN_OVERVIEW_ZOOM;
    const fit = path.length > 1 && (route || fitsAll()) ? path : coreOf(path);
    const view = { paddingTopLeft: topLeft, paddingBottomRight: bottomRight, maxZoom: 16 };
    if (fit.length > 1) map.current.fitBounds(L.latLngBounds(fit), view);
    else if (path.length === 1) map.current.setView(path[0], 16);

    if (!declutter) return;
    // Zoomed out, pins of the city centre pile up and no number can be read. Going down the list, a pin that would
    // cover one already drawn becomes a small dot. Zooming in (or picking it) brings its number back.
    // ponytail: every pin is checked against every drawn one on each zoom, fine up to a few hundred pins.
    const tidy = () => {
      const lmap = map.current;
      if (!lmap) return;
      const picked = points.find((p) => p.slug === selectedRef.current);
      const drawn: LeafletModule.Point[] = [];
      for (const point of picked ? [picked, ...points.filter((p) => p !== picked)] : points) {
        const marker = markers.current.get(point.slug);
        if (!marker) continue;
        const at = lmap.latLngToLayerPoint(marker.getLatLng());
        const small = drawn.some((other) => other.distanceTo(at) < PIN_GAP_PX);
        marker.getElement()?.classList.toggle("pin-small", small);
        if (point !== picked) marker.setZIndexOffset(small ? -1000 : 0);
        if (!small) drawn.push(at);
      }
    };
    tidyRef.current = tidy;
    tidy();
    const lmap = map.current;
    lmap.on("zoomend", tidy);
    return () => {
      lmap.off("zoomend", tidy);
      tidyRef.current = null;
    };
  }, [ready, points, route, popups, declutter, coverTop, coverBottom]);

  useEffect(() => {
    const L = leaflet.current;
    if (!ready || !L || !map.current) return;
    const restyle = (slug: string | null, on: boolean) => {
      const point = points.find((p) => p.slug === slug);
      const marker = slug ? markers.current.get(slug) : undefined;
      if (!point || !marker) return;
      marker.setIcon(pinIcon(L, point, on));
      marker.setZIndexOffset(on ? 1000 : 0);
    };
    restyle(highlighted.current, false);
    restyle(selected, true);
    highlighted.current = selected;
    selectedRef.current = selected;
    // A new icon element was just made for both pins, so their sizes have to be worked out again.
    tidyRef.current?.();
    const marker = selected ? markers.current.get(selected) : undefined;
    if (!marker) return;
    // Zoomed out, the pins of the Old Town overlap: selecting one also moves close enough to tell them apart.
    if (map.current.getZoom() < 15) map.current.setView(marker.getLatLng(), 15);
    else if (!map.current.getBounds().pad(-0.15).contains(marker.getLatLng())) map.current.panTo(marker.getLatLng());
  }, [ready, selected, points]);

  function locate() {
    setMessage(null);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const L = leaflet.current;
        if (!L || !map.current) return;
        const dot = document.createElement("span");
        dot.className = "pin pin-me";
        me.current?.remove();
        me.current = L.marker([coords.latitude, coords.longitude], {
          icon: L.divIcon({ className: "pin-wrap", html: dot, iconSize: [30, 30], iconAnchor: [15, 15] }),
          title: "Tu jesteś",
          alt: "Tu jesteś",
          interactive: false,
        }).addTo(map.current);
        map.current.setView([coords.latitude, coords.longitude], 15);
      },
      () => setMessage("Nie mam dostępu do lokalizacji. Włącz ją w ustawieniach przeglądarki."),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  return (
    <div className={cn("relative", className)}>
      <div ref={container} role="region" aria-label="Mapa miejsc" className="map-root h-full w-full" />
      {canLocate && (
        <button
          type="button"
          onClick={locate}
          className={cn(
            "absolute z-[1] inline-flex h-11 items-center gap-2 rounded-md border bg-card px-3 text-sm hover:bg-accent active:bg-accent",
            locateClassName,
          )}
        >
          <LocateFixed aria-hidden="true" className="size-4" />
          Gdzie jestem
        </button>
      )}
      {message && (
        <p role="status" className="absolute inset-x-3 bottom-8 z-[1] rounded-md border bg-card p-3 text-sm">
          {message}
        </p>
      )}
    </div>
  );
}

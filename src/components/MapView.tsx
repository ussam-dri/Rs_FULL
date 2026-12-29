import { useEffect, useRef, useState } from "react";
import "maplibre-gl/dist/maplibre-gl.css";
import type { Map as MlMap, Marker } from "maplibre-gl";
import { useI18n } from "@/i18n";
import { cn } from "@/lib/utils";

export type MapPoint = { id: string; lat: number; lng: number; kind: "customer" | "driver" | "restaurant"; label: string };
const DOT: Record<MapPoint["kind"], string> = { customer: "bg-primary", driver: "bg-secondary", restaurant: "bg-success" };
type Lib = typeof import("maplibre-gl");

function markerElement(point: MapPoint) {
  const el = document.createElement("div");
  el.className = "flex flex-col items-center gap-1";
  const chip = document.createElement("span");
  chip.className = "max-w-32 truncate rounded-full bg-surface px-2 py-0.5 text-[11px] font-semibold text-foreground shadow-soft";
  chip.textContent = point.label;
  const dot = document.createElement("span");
  dot.className = cn("block rounded-full border-2 border-surface shadow-soft", point.kind === "driver" ? "h-5 w-5" : "h-4 w-4", DOT[point.kind]);
  el.append(chip, dot);
  return el;
}

/** OpenFreeMap street map with labelled points. It reframes only when the set of points changes. */
export function MapView({ points, className }: { points: MapPoint[]; className?: string }) {
  const { t } = useI18n();
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<MlMap | null>(null);
  const lib = useRef<Lib | null>(null);
  const markers = useRef(new Map<string, Marker>());
  const framed = useRef("");
  const start = useRef(points[0]);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const shown = markers.current;
    void (async () => {
      try {
        const [ml, worker] = await Promise.all([import("maplibre-gl"), import("maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url")]);
        if (cancelled || !box.current) return;
        ml.setWorkerUrl(worker.default);
        const first = start.current;
        const m = new ml.Map({ container: box.current, style: "https://tiles.openfreemap.org/styles/liberty", center: first ? [first.lng, first.lat] : [-9.5674375, 30.3830625], zoom: 14 });
        m.addControl(new ml.NavigationControl({ showCompass: false }), "top-right");
        lib.current = ml; map.current = m;
        setReady(true);
      } catch { if (!cancelled) setFailed(true); }
    })();
    return () => { cancelled = true; shown.forEach((mk) => mk.remove()); shown.clear(); map.current?.remove(); map.current = null; };
  }, []);

  useEffect(() => {
    const m = map.current; const ml = lib.current;
    if (!ready || !m || !ml) return;
    const ids = new Set(points.map((p) => p.id));
    markers.current.forEach((mk, id) => { if (!ids.has(id)) { mk.remove(); markers.current.delete(id); } });
    for (const p of points) {
      const existing = markers.current.get(p.id);
      if (existing) existing.setLngLat([p.lng, p.lat]);
      else markers.current.set(p.id, new ml.Marker({ element: markerElement(p), anchor: "bottom" }).setLngLat([p.lng, p.lat]).addTo(m));
    }
    const key = [...ids].sort().join("|");
    if (key === framed.current) return;
    framed.current = key;
    const first = points[0];
    if (!first) return;
    if (points.length === 1) { m.jumpTo({ center: [first.lng, first.lat], zoom: 15 }); return; }
    const bounds = new ml.LngLatBounds([first.lng, first.lat], [first.lng, first.lat]);
    for (const p of points) bounds.extend([p.lng, p.lat]);
    m.fitBounds(bounds, { padding: 60, maxZoom: 16, animate: false });
  }, [points, ready]);

  if (failed) return <p className="rounded-2xl bg-muted p-4 text-sm text-muted-foreground">{t.common.errorBody}</p>;
  return <div ref={box} role="region" aria-label={t.geo.map} dir="ltr" className={cn("h-64 w-full overflow-hidden rounded-2xl bg-muted", className)} />;
}

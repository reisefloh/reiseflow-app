"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { useEffect, useMemo, useState } from "react";
import { CircleMarker, MapContainer, Polyline, Popup, TileLayer } from "react-leaflet";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import "leaflet/dist/leaflet.css";
import { db } from "@/lib/db/db";
import type { Address, CourseCycle } from "@/lib/db/types";
import { resolveLine } from "@/lib/distance/cache";

interface Spot {
  lat: number;
  lon: number;
  label: string;
  dates: string[];
}

const START = "#15803d";
const ZFSL = "#7c3aed";

export default function VisitMap({ cycle }: { cycle: CourseCycle }) {
  const visits = useLiveQuery(() => db.visits.where("cycleId").equals(cycle.id).toArray(), [cycle.id]);
  const schools = useLiveQuery(() => db.schools.where("cycleId").equals(cycle.id).toArray(), [cycle.id]);
  const starts = useLiveQuery(() => db.startLocations.toArray(), []);
  // the ZfsL always, other start locations only when a visit of this cycle departs there
  const { bases, basesUnlocated } = useMemo(() => {
    const used = new Set((visits ?? []).map((v) => v.departureStartLocationId));
    const shown = (starts ?? []).filter((l) => l.kind === "zfsl" || used.has(l.id));
    const located = shown.filter((l) => l.address.lat != null && l.address.lon != null);
    return {
      bases: located.map((l) => ({ id: l.id, zfsl: l.kind === "zfsl", name: l.name, lat: l.address.lat!, lon: l.address.lon!, trips: (visits ?? []).filter((v) => v.departureStartLocationId === l.id).length })),
      basesUnlocated: shown.length - located.length,
    };
  }, [visits, starts]);
  const [showRoutes, setShowRoutes] = useState(false);
  // one line per departure/destination pair; dashed while all its visits are only planned
  const routes = useMemo(() => {
    const m = new Map<string, { a: Address; b: Address; from: [number, number]; to: [number, number]; n: number; planned: boolean }>();
    for (const v of visits ?? []) {
      const a = v.departure, b = v.destination;
      if (a.lat == null || a.lon == null || b.lat == null || b.lon == null) continue;
      const k = `${a.lat.toFixed(5)},${a.lon.toFixed(5)}>${b.lat.toFixed(5)},${b.lon.toFixed(5)}`;
      const r = m.get(k) ?? { a, b, from: [a.lat, a.lon], to: [b.lat, b.lon], n: 0, planned: true };
      r.n++;
      if (!v.planned) r.planned = false;
      m.set(k, r);
    }
    return [...m.entries()];
  }, [visits]);
  // road geometry per pair, loaded when the switch is on; null = not available, drawn as a straight line
  const [lines, setLines] = useState<Record<string, [number, number][] | null>>({});
  useEffect(() => {
    if (!showRoutes) return;
    let live = true;
    (async () => {
      for (const [k, r] of routes) {
        if (!live) return;
        if (k in lines) continue;
        const line = await resolveLine(r.a, r.b);
        if (live) setLines((l) => ({ ...l, [k]: line }));
      }
    })();
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showRoutes, routes]);
  const straight = showRoutes && routes.some(([k]) => lines[k] === null);
  const { spots, open, unlocated } = useMemo(() => {
    const m = new Map<string, Spot>();
    let unlocated = 0;
    for (const v of visits ?? []) {
      const { lat, lon, street, postcode, city, label } = v.destination;
      if (lat == null || lon == null) {
        unlocated++;
        continue;
      }
      const k = `${lat.toFixed(5)},${lon.toFixed(5)}`;
      const s = m.get(k) ?? { lat, lon, label: label || `${street}, ${postcode} ${city}`, dates: [] };
      s.dates.push(v.date);
      m.set(k, s);
    }
    // schools without a visit yet, shown in a different colour
    const open = new Map<string, Spot>();
    for (const sc of schools ?? []) {
      const { lat, lon } = sc.address;
      if (lat == null || lon == null) continue;
      const k = `${lat.toFixed(5)},${lon.toFixed(5)}`;
      if (!m.has(k)) open.set(k, { lat, lon, label: sc.name, dates: [] });
    }
    return { spots: [...m.values()], open: [...open.values()], unlocated };
  }, [visits, schools]);

  if (visits === undefined) return <p>Lädt …</p>;
  if (!spots.length && !open.length && !bases.length) return <p className="text-muted-foreground">Keine Besuche oder Schulen mit Koordinaten.</p>;

  const bounds = [...spots, ...open, ...bases].map((s) => [s.lat, s.lon] as [number, number]);
  return (
    <div className="grid gap-2">
      {routes.length > 0 && (
        <Label className="w-fit gap-2 font-normal">
          <Switch checked={showRoutes} onCheckedChange={setShowRoutes} />
          Fahrtwege anzeigen
        </Label>
      )}
      <MapContainer bounds={bounds} boundsOptions={{ padding: [40, 40], maxZoom: 14 }} className="h-[28rem] w-full rounded-md border">
        <TileLayer
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        />
        {showRoutes && routes.map(([k, r]) => (
          <Polyline key={`${k}${lines[k] ? "r" : "s"}`} positions={lines[k] ?? [r.from, r.to]} pathOptions={{ color: "#1d4ed8", weight: lines[k] ? Math.min(3 + r.n, 7) : 2, opacity: lines[k] ? 0.6 : 0.35, dashArray: r.planned ? "6 8" : undefined }} />
        ))}
        {spots.map((s) => (
          <CircleMarker key={`${s.lat},${s.lon}`} center={[s.lat, s.lon]} radius={8 + Math.min(s.dates.length, 6)} pathOptions={{ color: "#1d4ed8", fillOpacity: 0.6 }}>
            <Popup>
              <strong>{s.label}</strong>
              <br />
              {s.dates.length} Besuch(e)
            </Popup>
          </CircleMarker>
        ))}
        {open.map((s) => (
          <CircleMarker key={`o${s.lat},${s.lon}`} center={[s.lat, s.lon]} radius={8} pathOptions={{ color: "#d97706", fillOpacity: 0.5 }}>
            <Popup>
              <strong>{s.label}</strong>
              <br />
              Noch kein Besuch
            </Popup>
          </CircleMarker>
        ))}
        {bases.map((b) => (
          <CircleMarker key={`b${b.id}`} center={[b.lat, b.lon]} radius={7} pathOptions={{ color: b.zfsl ? ZFSL : START, weight: 3, fillColor: b.zfsl ? ZFSL : START, fillOpacity: 0.95 }}>
            <Popup>
              <strong>{b.name}</strong>
              <br />
              {b.zfsl ? "ZfsL" : "Startort"}{b.trips > 0 && ` · ${b.trips} Abfahrt(en)`}
            </Popup>
          </CircleMarker>
        ))}
      </MapContainer>
      <p className="flex flex-wrap gap-x-4 text-sm text-muted-foreground">
        <span><span className="mr-1 inline-block size-2.5 rounded-full bg-[#1d4ed8]" aria-hidden />Schule mit Besuch</span>
        <span><span className="mr-1 inline-block size-2.5 rounded-full bg-[#d97706]" aria-hidden />Schule ohne Besuch</span>
        {bases.some((b) => !b.zfsl) && <span><span className="mr-1 inline-block size-2.5 rounded-full" style={{ background: START }} aria-hidden />Startort</span>}
        {bases.some((b) => b.zfsl) && <span><span className="mr-1 inline-block size-2.5 rounded-full" style={{ background: ZFSL }} aria-hidden />ZfsL</span>}
        {showRoutes && <span>Linien: Fahrtweg vom Abfahrtsort zur Schule, gestrichelt = nur geplant</span>}
      </p>
      {straight && <p className="text-sm text-muted-foreground">Einige Fahrtwege konnten nicht geladen werden und sind als dünne gerade Linie gezeichnet.</p>}
      {basesUnlocated > 0 && (
        <p className="text-sm text-muted-foreground">
          {basesUnlocated} Startort(e) ohne Koordinaten nicht dargestellt. Wählen Sie die Adresse unter Einstellungen → Startorte aus den Vorschlägen.
        </p>
      )}
      {unlocated > 0 && <p className="text-sm text-muted-foreground">{unlocated} Besuch(e) ohne Koordinaten nicht dargestellt.</p>}
    </div>
  );
}

"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { useMemo } from "react";
import { CircleMarker, MapContainer, Popup, TileLayer } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import { db } from "@/lib/db/db";
import type { CourseCycle } from "@/lib/db/types";

interface Spot {
  lat: number;
  lon: number;
  label: string;
  dates: string[];
}

export default function VisitMap({ cycle }: { cycle: CourseCycle }) {
  const visits = useLiveQuery(() => db.visits.where("cycleId").equals(cycle.id).toArray(), [cycle.id]);
  const schools = useLiveQuery(() => db.schools.where("cycleId").equals(cycle.id).toArray(), [cycle.id]);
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
  if (!spots.length && !open.length) return <p className="text-muted-foreground">Keine Besuche oder Schulen mit Koordinaten.</p>;

  const bounds = [...spots, ...open].map((s) => [s.lat, s.lon] as [number, number]);
  return (
    <div className="grid gap-2">
      <MapContainer bounds={bounds} boundsOptions={{ padding: [40, 40], maxZoom: 14 }} className="h-[28rem] w-full rounded-md border">
        <TileLayer
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        />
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
      </MapContainer>
      <p className="flex flex-wrap gap-x-4 text-sm text-muted-foreground">
        <span><span className="mr-1 inline-block size-2.5 rounded-full bg-[#1d4ed8]" aria-hidden />Schule mit Besuch</span>
        <span><span className="mr-1 inline-block size-2.5 rounded-full bg-[#d97706]" aria-hidden />Schule ohne Besuch</span>
      </p>
      {unlocated > 0 && <p className="text-sm text-muted-foreground">{unlocated} Besuch(e) ohne Koordinaten nicht dargestellt.</p>}
    </div>
  );
}

const BASE = "https://api.heigit.org";

export class OrsError extends Error {
  constructor(public status: 400 | 422 | 429 | 502, message: string) {
    super(message);
  }
}

function key() {
  const k = process.env.ORS_API_KEY;
  if (!k) throw new OrsError(502, "ORS_API_KEY fehlt");
  return k;
}

async function call(url: string, init?: RequestInit) {
  let r: Response;
  try {
    r = await fetch(url, { ...init, headers: { Authorization: key(), "Content-Type": "application/json", ...init?.headers } });
  } catch {
    throw new OrsError(502, "Dienst nicht erreichbar");
  }
  if (r.status === 429) throw new OrsError(429, "Zu viele Anfragen");
  if (r.status === 404) throw new OrsError(422, "Keine Route gefunden");
  if (!r.ok) throw new OrsError(r.status >= 400 && r.status < 500 && r.status !== 401 && r.status !== 403 ? 422 : 502, "Dienstfehler");
  return r.json();
}

export interface GeoResult {
  label: string;
  street: string;
  postcode: string;
  city: string;
  lat: number;
  lon: number;
}

export async function geocode(q: string, size = 5): Promise<GeoResult[]> {
  const url = `${BASE}/pelias/v1/search?text=${encodeURIComponent(q)}&boundary.country=DE&size=${size}&lang=de`;
  const j = await call(url);
  return (j.features ?? [])
    .map((f: { properties: Record<string, string>; geometry: { coordinates: [number, number] } }) => {
      const p = f.properties;
      const street = [p.street ?? p.name, p.housenumber].filter(Boolean).join(" ");
      return {
        label: p.label,
        street,
        postcode: p.postalcode ?? "",
        city: p.locality ?? p.localadmin ?? p.county ?? "",
        lat: f.geometry.coordinates[1],
        lon: f.geometry.coordinates[0],
      };
    })
    .filter((r: GeoResult) => r.street && r.postcode && r.city);
}

export async function drivingKm(from: { lat: number; lon: number }, to: { lat: number; lon: number }): Promise<number> {
  const j = await call(`${BASE}/openrouteservice/v2/directions/driving-car`, {
    method: "POST",
    body: JSON.stringify({ coordinates: [[from.lon, from.lat], [to.lon, to.lat]] }),
  });
  const m = j.routes?.[0]?.summary?.distance;
  if (typeof m !== "number") throw new OrsError(422, "Keine Route gefunden");
  return m / 1000;
}

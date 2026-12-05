import { NextResponse } from "next/server";
import { driving, geocode, OrsError } from "@/lib/distance/ors";

interface Point {
  lat?: number;
  lon?: number;
  street?: string;
  postcode?: string;
  city?: string;
}

const hasCoords = (p: Point): p is { lat: number; lon: number } =>
  typeof p?.lat === "number" && typeof p?.lon === "number" && Math.abs(p.lat) <= 90 && Math.abs(p.lon) <= 180;

/** Accepts coordinates; plain addresses are geocoded first so manually typed addresses still work. */
async function toCoords(p: Point) {
  if (hasCoords(p)) return p;
  if (!p?.street || !p?.postcode || !p?.city) throw new OrsError(400, "Ungültige Adresse");
  const [hit] = await geocode(`${p.street}, ${p.postcode} ${p.city}`, 1);
  if (!hit) throw new OrsError(422, "Adresse nicht gefunden");
  return hit;
}

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);
    if (!body?.from || !body?.to) throw new OrsError(400, "Ungültige Anfrage");
    const [from, to] = await Promise.all([toCoords(body.from), toCoords(body.to)]);
    if (body.geometry) {
      const r = await driving(from, to);
      return NextResponse.json({ oneWayKm: r.km, oneWayMin: r.min, line: r.line ?? [] });
    }
    const r = await driving(from, to, false);
    return NextResponse.json({ oneWayKm: r.km, oneWayMin: r.min });
  } catch (e) {
    console.error("[api/route]", e instanceof Error ? e.message : e);
    const status = e instanceof OrsError ? e.status : 502;
    return NextResponse.json({ error: "Entfernung nicht berechenbar" }, { status });
  }
}

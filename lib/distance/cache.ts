import { db } from "@/lib/db/db";
import { apiFetch } from "@/lib/analytics/api-wrapper";
import type { Address } from "@/lib/db/types";
import { addressKey, fetchOneWayKm, roundTripKm, type OneWayFetcher } from "./distance";

const key = (from: Address, to: Address) => `${addressKey(from)}>${addressKey(to)}`;

export async function getCachedOneWay(from: Address, to: Address) {
  return (await db.routeCache.get(key(from, to)))?.oneWayKm;
}

/** Road geometry for an address pair as [lat, lon] points; fetched once and cached. null = not available (offline, no route). */
export async function resolveLine(from: Address, to: Address): Promise<[number, number][] | null> {
  const k = key(from, to);
  const cached = await db.routeCache.get(k);
  if (cached?.line) return cached.line;
  try {
    const r = await apiFetch("/api/route", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ from, to, geometry: true }) });
    if (!r.ok) return null;
    const j = (await r.json()) as { oneWayKm: number; line: [number, number][] };
    if (!j.line?.length) return null;
    // the stored distance stays: the sheet must not change because the map was opened
    await db.routeCache.put({ key: k, oneWayKm: cached?.oneWayKm ?? j.oneWayKm, fetchedAt: cached?.fetchedAt ?? new Date().toISOString(), line: j.line });
    return j.line;
  } catch {
    return null;
  }
}

/** One-way driving minutes for an address pair; fetched once and cached next to the distance. null = not available. */
export async function resolveOneWayMin(from: Address, to: Address): Promise<number | null> {
  const k = key(from, to);
  const cached = await db.routeCache.get(k);
  if (cached?.oneWayMin !== undefined) return cached.oneWayMin;
  try {
    const r = await apiFetch("/api/route", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ from, to }) });
    if (!r.ok) return null;
    const j = (await r.json()) as { oneWayKm: number; oneWayMin?: number };
    if (typeof j.oneWayMin !== "number") return null;
    // the stored distance stays: the sheet must not change because times were computed
    await db.routeCache.put({ ...cached, key: k, oneWayKm: cached?.oneWayKm ?? j.oneWayKm, oneWayMin: j.oneWayMin, fetchedAt: cached?.fetchedAt ?? new Date().toISOString() });
    return j.oneWayMin;
  } catch {
    return null;
  }
}

/** Cached round-trip km for an address pair; fetches and caches when missing. null = could not compute. */
export async function resolveRoundTrip(
  from: Address,
  to: Address,
  fetcher: OneWayFetcher = fetchOneWayKm,
): Promise<number | null> {
  const cached = await getCachedOneWay(from, to);
  if (cached !== undefined) return roundTripKm(cached);
  try {
    const oneWay = await fetcher(from, to);
    await db.routeCache.put({ key: key(from, to), oneWayKm: oneWay, fetchedAt: new Date().toISOString() });
    return roundTripKm(oneWay);
  } catch {
    return null;
  }
}

import { db } from "@/lib/db/db";
import type { Address } from "@/lib/db/types";
import { addressKey, fetchOneWayKm, roundTripKm, type OneWayFetcher } from "./distance";

const key = (from: Address, to: Address) => `${addressKey(from)}>${addressKey(to)}`;

export async function getCachedOneWay(from: Address, to: Address) {
  return (await db.routeCache.get(key(from, to)))?.oneWayKm;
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

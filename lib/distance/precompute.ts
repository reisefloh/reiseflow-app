import { db } from "@/lib/db/db";
import type { OneWayFetcher } from "./distance";
import { getCachedOneWay, resolveRoundTrip } from "./cache";
import { fetchOneWayKm } from "./distance";

/** Warms the route cache for every start location × school pair. Failures are skipped quietly. */
export async function precomputeDistances(
  cycleId: string,
  onProgress?: (done: number, total: number) => void,
  fetcher: OneWayFetcher = fetchOneWayKm,
): Promise<void> {
  const [starts, schools] = await Promise.all([
    db.startLocations.toArray(),
    db.schools.where("cycleId").equals(cycleId).toArray(),
  ]);
  const pairs: [typeof starts[number], typeof schools[number]][] = [];
  for (const s of starts) for (const sc of schools) pairs.push([s, sc]);
  let done = 0;
  for (const [s, sc] of pairs) {
    if ((await getCachedOneWay(s.address, sc.address)) === undefined) {
      await resolveRoundTrip(s.address, sc.address, fetcher);
    }
    onProgress?.(++done, pairs.length);
  }
}

/** Warms the route cache for every school × school pair (needed for chained stops in the planner). */
export async function precomputeSchoolPairs(
  cycleId: string,
  onProgress?: (done: number, total: number) => void,
  fetcher: OneWayFetcher = fetchOneWayKm,
): Promise<void> {
  const schools = await db.schools.where("cycleId").equals(cycleId).toArray();
  const pairs: [typeof schools[number], typeof schools[number]][] = [];
  for (let i = 0; i < schools.length; i++) for (let j = i + 1; j < schools.length; j++) pairs.push([schools[i], schools[j]]);
  let done = 0;
  for (const [a, b] of pairs) {
    if ((await getCachedOneWay(a.address, b.address)) === undefined && (await getCachedOneWay(b.address, a.address)) === undefined) {
      await resolveRoundTrip(a.address, b.address, fetcher);
    }
    onProgress?.(++done, pairs.length);
  }
}

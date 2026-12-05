import { resolveOneWayMin } from "@/lib/distance/cache";
import type { Address } from "@/lib/db/types";
import type { CalendarImportProposal } from "./types";

const STEP = 5;
const toMin = (t: string) => +t.slice(0, 2) * 60 + +t.slice(3, 5);
const toTime = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

/** Calendar times are net attendance; the sheet needs departure to return. Rounded outwards to 5 minutes. */
export function travelWindow(start: string, end: string, oneWayMin: number) {
  const s = Math.max(0, Math.floor((toMin(start) - oneWayMin) / STEP) * STEP);
  const e = Math.min(23 * 60 + 59, Math.ceil((toMin(end) + oneWayMin) / STEP) * STEP);
  return { startTime: toTime(s), endTime: toTime(e) };
}

const complete = (a: Address) => !!a.street.trim() && !!a.postcode.trim() && !!a.city.trim();

/** Sets start/end of every proposal with a known route to calendar time ± driving time. Returns how many had no route. */
export async function applyTravelTimes(
  proposals: CalendarImportProposal[],
  minutes: (from: Address, to: Address) => Promise<number | null> = resolveOneWayMin,
): Promise<{ proposals: CalendarImportProposal[]; failed: number }> {
  const memo = new Map<string, Promise<number | null>>();
  const lookup = (from: Address, to: Address) => {
    const k = `${from.street}|${from.postcode}|${to.street}|${to.postcode}`;
    if (!memo.has(k)) memo.set(k, minutes(from, to));
    return memo.get(k)!;
  };
  let failed = 0;
  const next: CalendarImportProposal[] = [];
  for (const p of proposals) {
    const { startTime, endTime } = p.event;
    if (!startTime || !endTime || !p.visit.studentId || !complete(p.visit.departure) || !complete(p.visit.destination)) {
      next.push(p);
      continue;
    }
    const min = await lookup(p.visit.departure, p.visit.destination);
    if (min === null) {
      failed++;
      next.push(p);
      continue;
    }
    next.push({ ...p, travelMin: Math.round(min), visit: { ...p.visit, ...travelWindow(startTime, endTime, min) } });
  }
  return { proposals: next, failed };
}

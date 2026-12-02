import { addDays, format, isWeekend, parseISO } from "date-fns";
import { defaultDuration } from "@/lib/calc/calc";
import { DEFAULT_VISITS_PER_STUDENT } from "@/lib/calc/forecast";
import { db } from "@/lib/db/db";
import { getProfile } from "@/lib/db/profile";
import { newId } from "@/lib/db/repositories";
import { stopKm, type Plan, type PlanStudent } from "./plan";
import { getCachedOneWay } from "@/lib/distance/cache";
import { roundTripKm } from "@/lib/distance/distance";
import type { Address, CourseCycle, School, StartLocation, Student, Visit } from "@/lib/db/types";

const iso = (d: Date) => format(d, "yyyy-MM-dd");

/** Monday to Friday between from and to (inclusive), without the excluded days. */
export function workingDays(from: string, to: string, excluded: string[] = []): string[] {
  const out: string[] = [];
  for (let d = parseISO(from); iso(d) <= to; d = addDays(d, 1)) {
    if (!isWeekend(d) && !excluded.includes(iso(d))) out.push(iso(d));
  }
  return out;
}

export interface PlanContext {
  students: Student[];
  schools: School[];
  visits: Visit[];
  start?: StartLocation;
  dist: (a: string, b: string) => number | null;
  /** Students ready for the planner: open = target - done - already planned. */
  planStudents: PlanStudent[];
  target: number;
}

/** Loads cycle data and cached routes. Node ids: "start" and school ids. */
export async function loadPlanContext(cycle: CourseCycle): Promise<PlanContext> {
  const [students, schools, visits, profile] = await Promise.all([
    db.students.where("cycleId").equals(cycle.id).toArray(),
    db.schools.where("cycleId").equals(cycle.id).toArray(),
    db.visits.where("cycleId").equals(cycle.id).toArray(),
    getProfile(),
  ]);
  const start = profile.defaultStartLocationId ? await db.startLocations.get(profile.defaultStartLocationId) : undefined;
  const nodes = new Map<string, Address>(schools.map((s) => [s.id, s.address]));
  if (start) nodes.set("start", start.address);

  const km = new Map<string, number>();
  const ids = [...nodes.keys()];
  for (const a of ids) {
    for (const b of ids) {
      if (a === b || km.has(`${b}|${a}`)) continue;
      const d = (await getCachedOneWay(nodes.get(a)!, nodes.get(b)!)) ?? (await getCachedOneWay(nodes.get(b)!, nodes.get(a)!));
      if (d !== undefined) km.set(`${a}|${b}`, d);
    }
  }
  const dist = (a: string, b: string) => (a === b ? 0 : (km.get(`${a}|${b}`) ?? km.get(`${b}|${a}`) ?? null));

  const target = cycle.visitsPerStudent ?? DEFAULT_VISITS_PER_STUDENT;
  return { students, schools, visits, start, dist, planStudents: planStudentsOf(students, visits, target), target };
}

/** Students for the planner: open = target minus the visits that stay (done or planned). */
export function planStudentsOf(students: Student[], visits: Visit[], target: number): PlanStudent[] {
  return students.map((s) => {
    const own = visits.filter((v) => v.studentId === s.id);
    const done = own.filter((v) => !v.planned);
    return {
      id: s.id,
      schoolId: s.schoolId,
      open: Math.max(0, target - own.length),
      done: done.length,
      lastVisit: done.map((v) => v.date).sort().at(-1),
    };
  });
}

const minutesOf = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

export interface PlanSaveOptions {
  /** start of the first visit of a day (HH:mm); further stops follow after a 30 minute break */
  dayStart?: string;
  /** km as if the driver returns via the previous schools instead of straight to the start */
  sameWayBack?: boolean;
  /** planned visits to delete first (re-planning) */
  replaceIds?: string[];
}

/** Stores the confirmed plan as planned visits. */
export async function createPlannedVisits(plan: Plan, ctx: PlanContext, cycle: CourseCycle, opts: PlanSaveOptions = {}): Promise<number> {
  const profile = await getProfile();
  const startMin = minutesOf(opts.dayStart ?? "08:00");
  const length = defaultDuration(profile, "Unterrichtsbesuch") ?? 90;
  if (!ctx.start) throw new Error("Kein Standard-Startort");

  const created: Visit[] = [];
  for (const day of plan.days) {
    let from = ctx.start.address;
    let fromStart = true;
    let at = startMin;
    const kms = stopKm(day.stops.map((s) => s.schoolId), ctx.dist, opts.sameWayBack);
    for (const [i, stop] of day.stops.entries()) {
      const school = ctx.schools.find((s) => s.id === stop.schoolId)!;
      const km = kms[i] ? roundTripKm(kms[i]! / 2) : undefined;
      created.push({
        id: newId(),
        cycleId: cycle.id,
        studentId: stop.studentId,
        date: day.date,
        purpose: "Unterrichtsbesuch",
        departure: from,
        departureStartLocationId: fromStart ? ctx.start.id : undefined,
        destination: school.address,
        startTime: hhmm(Math.min(at, 23 * 60)),
        endTime: hhmm(Math.min(at + length, 23 * 60 + 59)),
        vehicle: "car",
        distanceKm: km,
        distanceSource: km ? "computed" : "manual",
        passengers: 0,
        planned: true,
      });
      from = school.address;
      fromStart = false;
      at += length + 30;
    }
  }
  await db.transaction("rw", db.visits, async () => {
    if (opts.replaceIds?.length) await db.visits.bulkDelete(opts.replaceIds);
    await db.visits.bulkAdd(created);
  });
  return created.length;
}

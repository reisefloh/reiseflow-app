import { differenceInCalendarDays, format, parseISO, startOfISOWeek } from "date-fns";
import { RATES } from "@/lib/calc/rates";

export type Goal = "distance" | "even" | "fewest-first" | "oldest-first" | "fewest-days" | "lowest-cost";

export interface PlanStudent {
  id: string;
  schoolId: string;
  /** Visits still to plan. */
  open: number;
  done: number;
  lastVisit?: string;
}

export interface PlanInput {
  students: PlanStudent[];
  /** Candidate working days (YYYY-MM-DD, sorted); weekends and excluded days are filtered by the caller. */
  dates: string[];
  perDay: number;
  goal: Goal;
  /** One-way km between "start" and school ids or two school ids; null = unknown. */
  dist: (a: string, b: string) => number | null;
  pins?: Record<string, string[]>;
  blocked?: Record<string, string[]>;
  minGapDays?: number;
  maxDailyKm?: number;
  maxDaysPerWeek?: number;
  /** Visits that stay (already planned or done): they use capacity and count for spacing. */
  existing?: { studentId: string; date: string }[];
}

export interface PlannedDay {
  date: string;
  stops: { studentId: string; schoolId: string }[];
  /** Round trip start -> stops -> start, one-way km values summed. */
  km: number;
}

export interface Plan {
  days: PlannedDay[];
  unplanned: { studentId: string; count: number; reason: string }[];
  km: number;
  cost: number;
  /** Km if every visit were driven alone from the start location. */
  baselineKm: number;
}

interface Job { studentId: string; schoolId: string }

const START = "start";

/** Shortest route start -> stops -> start (few stops, so permutations are fine). Null if a leg is unknown. */
function route(schools: string[], dist: PlanInput["dist"]): { order: number[]; km: number } | null {
  const leg = (a: string, b: string) => {
    if (a === b) return 0;
    const d = dist(a, b);
    if (d !== null) return d;
    const x = dist(a, START);
    const y = dist(START, b);
    return x === null || y === null ? null : x + y;
  };
  let best: { order: number[]; km: number } | null = null;
  const perm = (rest: number[], done: number[]) => {
    if (!rest.length) {
      let km = 0;
      let prev = START;
      for (const i of [...done, -1]) {
        const next = i === -1 ? START : schools[i];
        const d = leg(prev, next);
        if (d === null) return;
        km += d;
        prev = next;
      }
      if (!best || km < best.km) best = { order: done, km };
      return;
    }
    rest.forEach((r, k) => perm(rest.filter((_, j) => j !== k), [...done, r]));
  };
  perm(schools.map((_, i) => i), []);
  return best;
}

const weekOf = (d: string) => format(startOfISOWeek(parseISO(d)), "yyyy-MM-dd");
const round1 = (n: number) => Math.round(n * 10) / 10;

/**
 * Km per stop of one day, in driving order. Default: every leg once, the way back to the start counts on the last stop.
 * sameWayBack: every leg out and back (the driver returns via the previous schools). null = a leg is unknown.
 */
export function stopKm(schools: string[], dist: PlanInput["dist"], sameWayBack = false): (number | null)[] {
  let prev = START;
  return schools.map((s, i) => {
    const d = dist(prev, s);
    prev = s;
    if (d === null) return null;
    if (sameWayBack) return d * 2;
    if (i < schools.length - 1) return d;
    const home = dist(s, START);
    return home === null ? null : d + home;
  });
}

/** Picks n dates spread evenly over the list. */
function spread(dates: string[], n: number): string[] {
  if (n >= dates.length) return dates;
  if (n <= 1) return dates.slice(0, 1);
  return Array.from(new Set(Array.from({ length: n }, (_, i) => dates[Math.round((i * (dates.length - 1)) / (n - 1))])));
}

/**
 * Greedy day-by-day planner. "lowest-cost" equals "distance": the allowance is per visit and does not depend
 * on the plan, so only km differ. Hard constraints always win over the goal; leftovers are reported.
 */
export function planVisits(input: PlanInput): Plan {
  const { students, dates, perDay, goal, dist } = input;
  const existing = input.existing ?? [];
  const byId = new Map(students.map((s) => [s.id, s]));
  const unplanned = new Map<string, { count: number; reason: string }>();
  const fail = (id: string, reason: string) => {
    const u = unplanned.get(id);
    if (u) u.count++;
    else unplanned.set(id, { count: 1, reason });
  };

  // One job per open visit; a school without a known route from the start cannot be planned.
  const jobs: Job[] = [];
  for (const s of students) {
    const ok = dist(START, s.schoolId) !== null;
    for (let i = 0; i < s.open; i++) {
      if (ok) jobs.push({ studentId: s.id, schoolId: s.schoolId });
      else fail(s.id, "Strecke fehlt");
    }
  }
  const baselineKm = jobs.reduce((a, j) => a + 2 * (dist(START, j.schoolId) ?? 0), 0);

  const days = new Map<string, Job[]>();
  const visitDates = new Map<string, string[]>();
  for (const e of existing) visitDates.set(e.studentId, [...(visitDates.get(e.studentId) ?? []), e.date]);
  const assigned = (id: string) => visitDates.get(id)?.length ?? 0;

  const feasible = (job: Job, date: string, day: Job[]) => {
    if (input.blocked?.[job.schoolId]?.includes(date)) return false;
    const pin = input.pins?.[job.studentId];
    if (pin?.length && !pin.includes(date)) return false;
    if (day.some((j) => j.studentId === job.studentId)) return false;
    const gap = input.minGapDays;
    if (gap && (visitDates.get(job.studentId) ?? []).some((d) => Math.abs(differenceInCalendarDays(parseISO(d), parseISO(date))) < gap)) return false;
    if (input.maxDaysPerWeek && !days.has(date)) {
      const wk = weekOf(date);
      const inWeek = new Set([...days.keys(), ...existing.map((e) => e.date)].filter((d) => weekOf(d) === wk));
      if (!inWeek.has(date) && inWeek.size >= input.maxDaysPerWeek) return false;
    }
    const r = route([...day, job].map((j) => j.schoolId), dist);
    return !!r && (!input.maxDailyKm || r.km <= input.maxDailyKm);
  };

  const need = Math.ceil(jobs.length / perDay);
  const chosen = goal === "fewest-days" ? dates.slice(0, need) : spread(dates, need);
  const order = [...chosen, ...dates.filter((d) => !chosen.includes(d))];
  const left = [...jobs];

  const seedScore = (j: Job): number => {
    const s = byId.get(j.studentId)!;
    switch (goal) {
      case "fewest-first": return s.done;
      case "oldest-first": return s.lastVisit ? parseISO(s.lastVisit).getTime() : 0;
      case "even": return s.done + assigned(s.id);
      default: return -(dist(START, j.schoolId) ?? 0);
    }
  };
  const dayKm = (day: Job[], extra: Job) => route([...day, extra].map((j) => j.schoolId), dist)!.km;

  for (const date of order) {
    if (!left.length) break;
    const day: Job[] = [];
    const room = perDay - existing.filter((e) => e.date === date).length;
    while (day.length < room && left.length) {
      const pool = left.filter((j) => feasible(j, date, day));
      if (!pool.length) break;
      const next = day.length === 0
        ? pool.reduce((a, b) => (seedScore(b) < seedScore(a) ? b : a))
        : pool.reduce((a, b) => (dayKm(day, b) < dayKm(day, a) ? b : a));
      day.push(next);
      left.splice(left.indexOf(next), 1);
      visitDates.set(next.studentId, [...(visitDates.get(next.studentId) ?? []), date]);
    }
    if (day.length) days.set(date, day);
  }
  for (const j of left) fail(j.studentId, "Keine passenden Tage");

  const out: PlannedDay[] = [...days.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, day]) => {
      const r = route(day.map((j) => j.schoolId), dist)!;
      return { date, stops: r.order.map((i) => day[i]), km: round1(r.km) };
    });
  const km = round1(out.reduce((a, d) => a + d.km, 0));
  return {
    days: out,
    unplanned: [...unplanned].map(([studentId, u]) => ({ studentId, ...u })),
    km,
    cost: Math.round(km * RATES.carPerKm * 100) / 100,
    baselineKm: round1(baselineKm),
  };
}

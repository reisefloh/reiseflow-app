import { describe, expect, it } from "vitest";
import { planVisits, stopKm, type PlanInput } from "@/lib/plan/plan";
import { sameDayPrevious } from "@/lib/db/visits";
import type { Visit } from "@/lib/db/types";

// A and B are 60 km from the start but 2 km apart; C is 10 km from the start in another direction.
const D: Record<string, number> = { "start|A": 60, "start|B": 60, "start|C": 10, "A|B": 2, "A|C": 65, "B|C": 65 };
const dist = (a: string, b: string) => D[`${a}|${b}`] ?? D[`${b}|${a}`] ?? (a === b ? 0 : null);
const dates = ["2026-03-02", "2026-03-03", "2026-03-04", "2026-03-05"];
const students = [
  { id: "s1", schoolId: "A", open: 1, done: 0 },
  { id: "s2", schoolId: "B", open: 1, done: 0 },
  { id: "s3", schoolId: "C", open: 1, done: 0 },
  { id: "s4", schoolId: "C", open: 1, done: 0 },
];
const base: PlanInput = { students, dates, perDay: 2, goal: "distance", dist };

describe("planVisits", () => {
  it("groups nearby schools on one day and beats the unsorted baseline", () => {
    const p = planVisits(base);
    const ab = p.days.find((d) => d.stops.some((s) => s.schoolId === "A"))!;
    expect(ab.stops.map((s) => s.schoolId).sort()).toEqual(["A", "B"]);
    expect(p.km).toBeLessThan(p.baselineKm);
    expect(p.unplanned).toEqual([]);
  });
  it("respects the visits-per-day limit", () => {
    const p = planVisits({ ...base, perDay: 1 });
    expect(p.days.every((d) => d.stops.length === 1)).toBe(true);
    expect(p.days).toHaveLength(4);
  });
  it("fewest-days packs the earliest dates", () => {
    const p = planVisits({ ...base, goal: "fewest-days" });
    expect(p.days.map((d) => d.date)).toEqual(["2026-03-02", "2026-03-03"]);
  });
  it("hard constraints beat the goal: pins, blocked days, max daily km", () => {
    const pinned = planVisits({ ...base, pins: { s3: ["2026-03-05"] } });
    expect(pinned.days.find((d) => d.stops.some((s) => s.studentId === "s3"))!.date).toBe("2026-03-05");
    const blocked = planVisits({ ...base, blocked: { A: dates.slice(0, 3) } });
    expect(blocked.days.find((d) => d.stops.some((s) => s.schoolId === "A"))!.date).toBe("2026-03-05");
    const capped = planVisits({ ...base, maxDailyKm: 130 });
    expect(capped.days.every((d) => d.km <= 130)).toBe(true);
  });
  it("reports students without a route or without a possible day instead of failing", () => {
    const p = planVisits({ ...base, students: [...students, { id: "s5", schoolId: "X", open: 2, done: 0 }], dates: dates.slice(0, 1), perDay: 1 });
    expect(p.unplanned.find((u) => u.studentId === "s5")).toEqual({ studentId: "s5", count: 2, reason: "Strecke fehlt" });
    expect(p.unplanned.some((u) => u.reason === "Keine passenden Tage")).toBe(true);
  });
  it("keeps existing visits: capacity and minimum gap", () => {
    const p = planVisits({
      ...base,
      students: [{ id: "s3", schoolId: "C", open: 1, done: 1 }],
      minGapDays: 2,
      existing: [{ studentId: "s3", date: "2026-03-02" }],
    });
    expect(p.days[0].date).toBe("2026-03-04");
  });
  it("planned (future) visits never count for chaining a manual entry", () => {
    const planned = { id: "p", date: "2099-03-02", startTime: "08:00", endTime: "09:00" } as Visit;
    expect(sameDayPrevious([planned], "2099-03-02", "10:00")).toBeUndefined();
    expect(sameDayPrevious([{ ...planned, date: "2026-03-02" }], "2026-03-02", "10:00")).toBeDefined();
  });
});

describe("stopKm", () => {
  it("counts each leg once and the way home on the last stop", () => {
    expect(stopKm(["A", "B"], dist)).toEqual([60, 62]); // start-A, then A-B plus B-start
    expect(stopKm(["C"], dist)).toEqual([20]);
  });
  it("counts every leg out and back when driving back the same way", () => {
    expect(stopKm(["A", "B"], dist, true)).toEqual([120, 4]);
  });
  it("returns null for a stop with an unknown leg", () => {
    expect(stopKm(["A", "X"], dist)).toEqual([60, null]);
  });
});

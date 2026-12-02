import { describe, expect, it } from "vitest";
import { visitWarnings } from "@/lib/validation/warnings";
import type { Visit } from "@/lib/db/types";

const other = { id: "o", studentId: "s", date: "2026-03-10" } as Visit;

describe("warnings", () => {
  it("duplicate visit", () => {
    expect(visitWarnings({ studentId: "s", date: "2026-03-10" }, [other])).toHaveLength(1);
    expect(visitWarnings({ id: "o", studentId: "s", date: "2026-03-10" }, [other])).toHaveLength(0);
    expect(visitWarnings({ studentId: "s", date: "2026-03-11" }, [other])).toHaveLength(0);
  });
  it("overlapping times on the same day", () => {
    const o = { id: "o", studentId: "x", date: "2026-03-10", startTime: "09:00", endTime: "11:00" } as Visit;
    expect(visitWarnings({ date: "2026-03-10", startTime: "10:00", endTime: "12:00" }, [o])).toHaveLength(1);
    expect(visitWarnings({ date: "2026-03-10", startTime: "11:00", endTime: "13:00" }, [o])).toHaveLength(0);
    expect(visitWarnings({ date: "2026-03-11", startTime: "10:00", endTime: "12:00" }, [o])).toHaveLength(0);
  });
  it("km far from the computed route", () => {
    const t = { startTime: "08:00", endTime: "11:00" };
    expect(visitWarnings({ ...t, distanceKm: 100 }, [], 134)).toHaveLength(1);
    expect(visitWarnings({ ...t, distanceKm: 130 }, [], 134)).toHaveLength(0);
    expect(visitWarnings({ ...t, distanceKm: 12 }, [], 10)).toHaveLength(0);
  });
  it("implausible duration and distance", () => {
    expect(visitWarnings({ startTime: "06:00", endTime: "19:00" }, [])).toHaveLength(1);
    expect(visitWarnings({ startTime: "08:00", endTime: "08:10" }, [])).toHaveLength(1);
    expect(visitWarnings({ startTime: "08:00", endTime: "11:00", distanceKm: 401 }, [])).toHaveLength(1);
    expect(visitWarnings({ startTime: "08:00", endTime: "11:00", distanceKm: 100 }, [])).toHaveLength(0);
  });
});

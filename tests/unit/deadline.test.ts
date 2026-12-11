import { describe, expect, it } from "vitest";
import { deadlineOf, deadlineState, dueVisits } from "@/lib/calc/deadline";

const today = new Date(2026, 11, 5);

describe("deadline", () => {
  it("ends six months after the visit", () => {
    expect(deadlineOf("2026-06-05")).toBe("2026-12-05");
  });
  it("classifies visits", () => {
    expect(deadlineState({ date: "2026-05-01" }, today)).toBe("overdue");
    expect(deadlineState({ date: "2026-06-20" }, today)).toBe("soon");
    expect(deadlineState({ date: "2026-10-01" }, today)).toBe("ok");
    expect(deadlineState({ date: "2026-05-01", settledAt: "2026-06-01" }, today)).toBe("settled");
  });
  it("lists only open, carried-out visits that are due, oldest first", () => {
    const list = [
      { date: "2026-06-20", startTime: "08:00" },
      { date: "2026-05-01", startTime: "08:00" },
      { date: "2026-05-02", startTime: "08:00", settledAt: "2026-06-01" },
      { date: "2026-10-01", startTime: "08:00" },
    ];
    expect(dueVisits(list, today).map((v) => v.date)).toEqual(["2026-05-01", "2026-06-20"]);
  });
});

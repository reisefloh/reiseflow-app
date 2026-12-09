import { describe, expect, it } from "vitest";
import { upcomingPlannedVisits, visitsToShareSummary } from "@/lib/export/visitSharing";
import type { School, Student, Visit } from "@/lib/db/types";

const school: School = { id: "school", cycleId: "cycle", name: "Grundschule Nord", address: { street: "Hauptstr. 1", postcode: "50667", city: "Köln" } };
const student: Student = { id: "laa-1", cycleId: "cycle", name: "Alex Beispiel", schoolId: school.id };
const visit = (id: string, date: string, studentId = student.id, planned = true): Visit => ({
  id,
  cycleId: "cycle",
  studentId,
  date,
  purpose: "Unterrichtsbesuch",
  departure: school.address,
  destination: school.address,
  startTime: "08:30",
  endTime: "10:00",
  vehicle: "car",
  distanceSource: "manual",
  passengers: 0,
  planned: planned || undefined,
});

describe("visit sharing", () => {
  it("selects this LAA's visits that have not started yet, in date order", () => {
    const visits = [
      visit("later", "2026-03-10"),
      visit("past", "2026-03-01"),
      visit("other-laa", "2026-03-04", "laa-2"),
      visit("unflagged-today", "2026-03-05", student.id, false),
      { ...visit("earlier-today", "2026-03-05"), startTime: "08:29" },
      visit("today", "2026-03-05"),
    ];

    expect(upcomingPlannedVisits(visits, student.id, "2026-03-05", "08:30").map((v) => v.id)).toEqual(["unflagged-today", "today", "later"]);
  });

  it("creates a summary containing only the selected LAA's visit details", () => {
    const summary = visitsToShareSummary(student, school, [visit("v1", "2026-03-05")]);

    expect(summary).toContain("Geplante Besuche für Alex Beispiel");
    expect(summary).toContain("Unterrichtsbesuch");
    expect(summary).toContain("Grundschule Nord, Hauptstr. 1, 50667 Köln");
    expect(summary).not.toContain("laa-2");
  });
});

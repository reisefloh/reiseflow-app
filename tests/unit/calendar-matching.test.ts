import { describe, expect, it } from "vitest";
import { matchCalendarEvent, normalizeCalendarText } from "@/lib/calendar/match";
import type { School, Student } from "@/lib/db/types";

const students: Student[] = [
  { id: "alex", cycleId: "c", name: "Alex Beispiel", schoolId: "one" },
  { id: "sam", cycleId: "c", name: "Sam Muster", schoolId: "two" },
  { id: "max", cycleId: "c", name: "Max Beispiel", schoolId: "three" },
];
const schools: School[] = [
  { id: "one", cycleId: "c", name: "Nord-Schule", address: { street: "A", postcode: "1", city: "X" } },
  { id: "two", cycleId: "c", name: "Muster-Gymnasium", address: { street: "B", postcode: "2", city: "X" } },
  { id: "three", cycleId: "c", name: "Süd-Schule", address: { street: "C", postcode: "3", city: "X" } },
];

const match = (title: string, description = "", location = "") =>
  matchCalendarEvent({ title, description, location }, students, schools);

describe("calendar student matching", () => {
  it("prefers unique full names and exposes evidence", () => {
    expect(match("Unterrichtsbesuch Alex Beispiel")).toMatchObject({
      status: "matched",
      studentId: "alex",
      evidence: "Unterrichtsbesuch Alex Beispiel",
    });
  });

  it("matches a unique surname", () => {
    expect(match("Besuch bei Muster")).toMatchObject({ status: "matched", studentId: "sam", reason: expect.stringContaining("Nachname") });
  });

  it("matches a school only when it identifies one student", () => {
    expect(match("Hospitation", "", "Muster-Gymnasium")).toMatchObject({ status: "matched", studentId: "sam" });
    expect(match("Hospitation", "", "Schule")).toMatchObject({ status: "unmatched" });
  });

  it("leaves shared names and conflicting names unassigned", () => {
    expect(match("Unterrichtsbesuch Beispiel")).toMatchObject({ status: "ambiguous", candidates: ["alex", "max"] });
    expect(match("Alex Beispiel und Sam Muster")).toMatchObject({ status: "ambiguous", candidates: ["alex", "sam"] });
  });

  it("normalizes accents, punctuation, and repeated whitespace", () => {
    expect(normalizeCalendarText("  École—MÜNCHEN,  12 ")).toBe("ecole munchen 12");
    expect(match("Besuch: Alex   Beispiel!").studentId).toBe("alex");
  });
});

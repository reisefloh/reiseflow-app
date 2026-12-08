import { describe, expect, it } from "vitest";
import { visitsToIcs } from "@/lib/export/ics";
import type { School, Student, Visit } from "@/lib/db/types";

const adr = { street: "Hauptstr. 1", postcode: "50667", city: "Köln" };
const school: School = { id: "sc", cycleId: "c", name: "Schule; Nord", address: adr };
const student: Student = { id: "st", cycleId: "c", name: "Max Muster", schoolId: "sc" };
const visit = { id: "v1", cycleId: "c", studentId: "st", date: "2026-03-05", purpose: "Unterrichtsbesuch", destination: adr, startTime: "08:30", endTime: "10:15", planned: true } as Visit;

describe("visitsToIcs", () => {
  const ics = visitsToIcs([visit], [student], [school], new Date("2026-01-01T00:00:00Z"));
  it("writes a CRLF calendar with local times and a stable UID", () => {
    expect(ics.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(ics).toContain("UID:v1@reiseflow\r\n");
    expect(ics).toContain("DTSTART:20260305T083000\r\n");
    expect(ics).toContain("DTEND:20260305T101500\r\n");
    expect(ics).toContain("SUMMARY:Unterrichtsbesuch: Max Muster\r\n");
  });
  it("escapes special characters and folds long lines", () => {
    expect(ics.replace(/\r\n /g, "")).toContain("LOCATION:Schule\\; Nord\\, Hauptstr. 1\\, 50667 Köln");
    const long = visitsToIcs([{ ...visit, destination: { ...adr, street: "ä".repeat(80) } }], [student], [school]);
    for (const l of long.split("\r\n")) expect(new TextEncoder().encode(l).length).toBeLessThanOrEqual(75);
  });
});

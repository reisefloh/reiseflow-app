import { describe, expect, it } from "vitest";
import { buildMail, mailtoHref } from "@/lib/mail/templates";

const ctx = { studentName: "Max Muster", schoolName: "Goethe-Gymnasium", senderName: "Dr. Anna Beispiel", date: "2026-03-05", startTime: "08:30", endTime: "10:15", purpose: "Unterrichtsbesuch" };

describe("buildMail", () => {
  it("fills placeholders for the school", () => {
    const m = buildMail("announce", "school", ctx);
    expect(m.subject).toBe("Unterrichtsbesuch am 05.03.2026");
    expect(m.body).toContain("Sehr geehrte Damen und Herren,");
    expect(m.body).toContain("Max Muster (Goethe-Gymnasium)");
    expect(m.body).toContain("Donnerstag, den 05.03.2026, 08:30 bis 10:15 Uhr");
    expect(m.body.endsWith("Mit freundlichen Grüßen\nDr. Anna Beispiel")).toBe(true);
  });
  it("addresses the student and tolerates missing data", () => {
    expect(buildMail("cancel", "student", ctx).body.startsWith("Guten Tag Max Muster,")).toBe(true);
    const m = buildMail("reschedule", "school", { ...ctx, studentName: undefined, schoolName: undefined, senderName: undefined, startTime: "" });
    expect(m.body).not.toContain("undefined");
    expect(m.body).not.toContain("Uhr");
  });
  it("encodes mailto links", () => {
    expect(mailtoHref({ subject: "A & B", body: "x\ny" })).toBe("mailto:?subject=A%20%26%20B&body=x%0Ay");
  });
});

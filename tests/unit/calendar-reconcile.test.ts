import { describe, expect, it } from "vitest";
import { classifyEvent, SIGNALS, type SignalId } from "@/lib/calendar/signals";
import { editDistance, personKey } from "@/lib/calendar/normalize";
import { reconcileEvents } from "@/lib/calendar/reconcile";
import type { CalendarEvent } from "@/lib/calendar/types";
import type { Student } from "@/lib/db/types";

function event(title: string, key = title, extra: Partial<CalendarEvent> = {}): CalendarEvent {
  return { source: "file", sourceEventId: key, sourceEventKey: key, title, date: "2026-03-10", startTime: "10:00", endTime: "11:00", timeZoneStatus: "resolved", recurring: false, ...extra };
}

const anna: Student = { id: "s1", cycleId: "c1", name: "Anna Müller", schoolId: "x" };

describe("normalize", () => {
  it("collapses name variants", () => {
    expect(personKey("Müller, Anna")).toBe(personKey("anna  müller"));
    expect(personKey("Dr. Anna Müller")).toBe(personKey("Anna Müller"));
  });

  it("measures edit distance", () => {
    expect(editDistance("anna", "ana")).toBe(1);
  });
});

describe("reconcileEvents", () => {
  it("groups events per person and resolves exact matches", () => {
    const groups = reconcileEvents([event("UB Anna Müller", "a"), event("Unterrichtsbesuch Anna Müller", "b")], [anna], new Map());
    expect(groups).toHaveLength(1);
    expect(groups[0].eventKeys).toEqual(["a", "b"]);
    expect(groups[0].resolution).toEqual({ kind: "existing", studentId: "s1" });
  });

  it("prefers a saved alias", () => {
    const key = personKey("Annie Mueller");
    const groups = reconcileEvents([event("UB Annie Mueller")], [anna], new Map([[key, "s1"]]));
    expect(groups.find((group) => group.key === key)?.resolution).toEqual({ kind: "existing", studentId: "s1" });
  });

  it("only suggests a surname match", () => {
    const [group] = reconcileEvents([event("UB Müller")], [anna], new Map());
    expect(group.resolution.kind).toBe("none");
    expect(group.suggestion).toBe("s1");
  });

  it("never reads holidays or all-day entries as people", () => {
    const groups = reconcileEvents([event("Dritter Advent"), event("Beginn Sommerzeit"), event("Sven Albrecht", "d", { startTime: undefined, endTime: undefined })], [], new Map());
    expect(groups.every((group) => group.key === "")).toBe(true);
  });

  it("joins nameless events to the person who shares their location", () => {
    const place = { location: "Hauptstraße 5, 45127 Essen" };
    const groups = reconcileEvents([event("Baskurt UB", "a", place), event("Baskurt Nachbesprechung", "b", place), event("Baskurt Einstieg", "c", place), event("UB", "d", place)], [], new Map());
    expect(groups.filter((group) => group.key)).toHaveLength(1);
    expect(groups.find((group) => group.key)?.eventKeys).toContain("d");
  });

  it("gives a single explicit UB date its own card", () => {
    const groups = reconcileEvents([event("Hr.Baskurt 4.UB", "a"), event("Hr. Çakanoglu (5.UB)", "b"), event("Fr. Iranpour-Candan 3.UB", "c"), event("Frau Iranpour-Candan Telefon", "d")], [], new Map());
    expect(groups.filter((group) => group.key).map((group) => group.displayName).sort()).toEqual(["Baskurt", "Iranpour-Candan", "Çakanoglu"]);
    expect(groups.find((group) => group.displayName === "Iranpour-Candan")?.eventKeys).toHaveLength(2);
    const upp = reconcileEvents([event("Dias-Sousa upp", "e"), event("Arik Upp", "f"), event("Letzter Tag PSS", "g")], [], new Map());
    expect(upp.filter((group) => group.key).map((group) => group.displayName).sort()).toEqual(["Arik", "Dias-Sousa"]);
  });

  it("gives a single explicit UB date its own card (basic)", () => {
    const groups = reconcileEvents([event("Hr. Külpmann 5. UB PSG", "a"), event("Fr. Goschütz (5.UB)", "b"), event("Beratung Müller", "c")], [], new Map());
    expect(groups.filter((group) => group.key).map((group) => group.displayName).sort()).toEqual(["Goschütz", "Külpmann"]);
  });

  it("reads a surname after Fr./Hr. and skips abbreviations and Einstieg", () => {
    const groups = reconcileEvents([event("Fr. Kourtidou 1. UB", "a"), event("Fr. Kourtidou 2. UB", "b"), event("Fr. Kourtidou 3. UB", "c"), event("PSS Schlösser Einstieg", "d")], [], new Map());
    expect(groups.map((group) => group.displayName).sort()).toEqual(["Kourtidou", "Ohne erkannte Person"]);
    expect(groups.find((group) => group.key)?.eventKeys).toHaveLength(3);
  });

  it("leaves unknown people with fewer than three plain dates to manual entry", () => {
    const [group] = reconcileEvents([event("Fr. Kourtidou Beratung", "a"), event("Fr. Kourtidou Besprechung", "b")], [], new Map());
    expect(group.key).toBe("");
  });

  it("keeps unknown people unresolved", () => {
    const [group] = reconcileEvents([event("UB Peter Schmidt")], [anna], new Map());
    expect(group.resolution.kind).toBe("none");
    expect(group.suggestion).toBeUndefined();
  });
});

describe("classifyEvent", () => {
  const all = new Set<SignalId>(SIGNALS.map((signal) => signal.id));

  it("returns nothing without enabled signals", () => {
    expect(classifyEvent(event("UB Anna Müller"), new Set(), true)).toBeUndefined();
  });

  it("rates a visit keyword plus known person as likely", () => {
    expect(classifyEvent(event("Unterrichtsbesuch Anna Müller"), all, true)?.likelihood).toBe("likely");
  });

  it("rates unrelated entries as unlikely", () => {
    expect(classifyEvent(event("Dritter Advent"), all, true)?.likelihood).toBe("unlikely");
  });

  it("lets a custom filter token mark an event as likely", () => {
    const custom = new Set<SignalId>(["custom"]);
    expect(classifyEvent(event("UB Schmidt"), custom, false, "*UB*")?.likelihood).toBe("likely");
    expect(classifyEvent(event("Klub Treffen"), custom, false, "*UB*")?.likelihood).toBe("unlikely");
    expect(classifyEvent(event("Klub Treffen"), custom, false, "*ub*")?.likelihood).toBe("likely");
    expect(classifyEvent(event("UB Schmidt"), custom, false, "")?.likelihood).toBe("unlikely");
  });
});

import { readFileSync } from "node:fs";
import { format } from "date-fns";
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db/db";
import { deleteAll } from "@/lib/backup/backup";
import { createCalendarProposals, confirmCalendarProposals } from "@/lib/calendar/import";
import { MAX_CALENDAR_BYTES, parseCalendarFile, parseCalendarText } from "@/lib/calendar/parse";
import type { CalendarEvent } from "@/lib/calendar/types";

const address = (street: string) => ({ street, postcode: "44227", city: "Dortmund" });
const cycle = { id: "cycle", name: "Kurs", startDate: "2026-01-01", endDate: "2027-12-31", active: true };
const event = (date: string, key = `visit-${date}`): CalendarEvent => ({
  source: "file",
  sourceEventId: key,
  sourceEventKey: `file:local:${key}`,
  title: "Unterrichtsbesuch Alex Beispiel",
  date,
  startTime: "09:00",
  endTime: "10:00",
  timeZoneStatus: "floating-local",
  recurring: false,
});

beforeEach(async () => {
  await deleteAll();
  await db.cycles.add(cycle);
  await db.schools.add({ id: "school", cycleId: cycle.id, name: "Beispielschule", address: address("Schulweg 2") });
  await db.students.add({ id: "alex", cycleId: cycle.id, name: "Alex Beispiel", schoolId: "school" });
  await db.startLocations.add({ id: "home", kind: "home", name: "Zuhause", address: address("Heim 1") });
  await db.profile.add({
    id: "profile",
    fullName: "Test",
    homeAddress: address("Heim 1"),
    stillTeachingAtSchool: false,
    bankName: "",
    iban: "",
    bic: "",
    accountKnown: false,
    defaultStartLocationId: "home",
    setupComplete: true,
  });
});

describe("calendar parser and import", () => {
  it("parses dated events and resolves an IANA time zone", async () => {
    const text = readFileSync("tests/fixtures/calendar/teaching-visits.ics", "utf8");
    const result = await parseCalendarText(text);
    expect(result.events).toHaveLength(3);
    expect(result.events[0]).toMatchObject({
      sourceEventId: "visit-alex-001@example.test",
      title: "Unterrichtsbesuch Alex Beispiel",
      date: "2027-01-12",
      startTime: "09:00",
      timeZoneStatus: "floating-local",
    });
    expect(result.events[1].timeZoneStatus).toBe("resolved");
    expect(result.issues).toEqual([]);
  });

  it("keeps valid events when a VEVENT is malformed", async () => {
    const text = readFileSync("tests/fixtures/calendar/malformed-event.ics", "utf8");
    const result = await parseCalendarText(text);
    expect(result.events).toHaveLength(1);
    expect(result.issues).toHaveLength(1);
  });

  it("skips recurrence rules without expanding them", async () => {
    const text = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "BEGIN:VEVENT",
      "UID:series-1",
      "DTSTART:20270112T090000",
      "DTEND:20270112T100000",
      "RRULE:FREQ=WEEKLY;COUNT=4",
      "SUMMARY:Unterrichtsbesuch Alex Beispiel",
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n");
    const result = await parseCalendarText(text);
    expect(result.events).toEqual([]);
    expect(result.skippedRecurring).toBe(1);
  });

  it("uses embedded time-zone definitions and flags unknown zones for correction", async () => {
    const text = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "BEGIN:VTIMEZONE",
      "TZID:Custom/Fixed",
      "BEGIN:STANDARD",
      "DTSTART:19700101T000000",
      "TZOFFSETFROM:+0300",
      "TZOFFSETTO:+0300",
      "TZNAME:Fixed",
      "END:STANDARD",
      "END:VTIMEZONE",
      "BEGIN:VEVENT",
      "UID:embedded-zone",
      "DTSTART;TZID=Custom/Fixed:20270112T090000",
      "DTEND;TZID=Custom/Fixed:20270112T100000",
      "SUMMARY:Embedded zone",
      "END:VEVENT",
      "BEGIN:VEVENT",
      "UID:unknown-zone",
      "DTSTART;TZID=Unknown/CalendarZone:20270112T090000",
      "DTEND;TZID=Unknown/CalendarZone:20270112T100000",
      "SUMMARY:Unknown zone",
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n");
    const [embedded, unknown] = (await parseCalendarText(text)).events;
    expect(embedded).toMatchObject({
      date: format(new Date("2027-01-12T06:00:00Z"), "yyyy-MM-dd"),
      startTime: format(new Date("2027-01-12T06:00:00Z"), "HH:mm"),
      timeZoneStatus: "resolved",
    });
    expect(unknown).toMatchObject({ startTime: "09:00", timeZoneStatus: "unresolved" });
  });

  it("rejects files and text over 10 MiB before parsing", async () => {
    const file = new File([new Uint8Array(MAX_CALENDAR_BYTES + 1)], "large.ics");
    await expect(parseCalendarFile(file)).rejects.toThrow("10 MiB");
    await expect(parseCalendarText("x".repeat(MAX_CALENDAR_BYTES + 1))).rejects.toThrow("10 MiB");
  });

  it("builds proposals without writing, then saves only confirmed future visits as planned", async () => {
    const proposals = await createCalendarProposals([event("2027-02-01")], {
      cycle,
      students: await db.students.toArray(),
      schools: await db.schools.toArray(),
      visits: await db.visits.toArray(),
      profile: await db.profile.get("profile"),
      startLocations: await db.startLocations.toArray(),
    });
    expect(await db.visits.count()).toBe(0);
    expect(proposals[0]).toMatchObject({
      selected: true,
      status: "suggested",
      visit: { purpose: "Unterrichtsbesuch", planned: true, departure: address("Heim 1"), destination: address("Schulweg 2") },
    });

    const created = await confirmCalendarProposals(proposals);
    expect(created).toHaveLength(1);
    expect(await db.visits.toArray()).toMatchObject([{ planned: true, calendarSourceEventKey: "file:local:visit-2027-02-01" }]);
  });

  it("blocks past visits until the teacher explicitly confirms them and detects re-imports", async () => {
    const context = {
      cycle,
      students: await db.students.toArray(),
      schools: await db.schools.toArray(),
      visits: await db.visits.toArray(),
      profile: await db.profile.get("profile"),
      startLocations: await db.startLocations.toArray(),
    };
    const proposals = await createCalendarProposals([event("2026-01-20")], context);
    await expect(confirmCalendarProposals(proposals)).rejects.toThrow("vergangene Termine");
    const created = await confirmCalendarProposals(proposals, true);
    expect(created[0].planned).toBeUndefined();

    const repeat = await createCalendarProposals([event("2026-01-20")], { ...context, visits: await db.visits.toArray() });
    expect(repeat[0].status).toBe("duplicate");
    expect(repeat[0].selected).toBe(false);
  });
});

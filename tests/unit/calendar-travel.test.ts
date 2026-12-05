import { describe, expect, it } from "vitest";
import { applyTravelTimes, travelWindow } from "@/lib/calendar/travel";
import { chainSameDay, departureFor } from "@/lib/calendar/import";
import type { CalendarImportProposal } from "@/lib/calendar/types";

describe("chainSameDay", () => {
  const p = (id: string, start: string, to: string, from = "Home") => ({
    id, status: "suggested",
    event: { sourceEventKey: id, startTime: start },
    visit: { studentId: id, date: "2026-12-07", departure: addr(from), destination: addr(to) },
  }) as unknown as CalendarImportProposal;

  it("departs from the school of the previous visit the same day", () => {
    const out = chainSameDay([p("a", "08:00", "Schule A"), p("b", "11:00", "Schule B")], { visits: [] } as never);
    expect(out[0].visit.departure.street).toBe("Home");
    expect(out[1].visit.departure.street).toBe("Schule A");
  });
  it("uses already saved visits too", () => {
    const saved = { date: "2026-12-07", startTime: "08:00", destination: addr("Saved") };
    expect(chainSameDay([p("b", "11:00", "Schule B")], { visits: [saved] } as never)[0].visit.departure.street).toBe("Saved");
  });
});

describe("departureFor", () => {
  it("ignores school departures of saved visits and falls back to the default start", () => {
    const visit = { studentId: "s", departure: addr("Schule A"), destination: addr("Schule B") };
    const context = {
      visits: [visit, visit],
      schools: [{ address: addr("Schule A") }],
      startLocations: [{ id: "h", address: addr("Home") }],
      profile: { defaultStartLocationId: "h" },
    } as never;
    expect(departureFor("s", context).address.street).toBe("Home");
  });
});

const addr = (street: string) => ({ street, postcode: "50667", city: "Köln" });

describe("travelWindow", () => {
  it("adds driving time both ways, rounded outwards to 5 minutes", () => {
    expect(travelWindow("10:00", "12:00", 23)).toEqual({ startTime: "09:35", endTime: "12:25" });
  });
  it("adds preparation before and debrief after, plus driving", () => {
    expect(travelWindow("10:00", "12:00", 30, { prep: 15, post: 30 })).toEqual({ startTime: "09:15", endTime: "13:00" });
  });
  it("clamps to the day", () => {
    expect(travelWindow("00:10", "23:50", 60)).toEqual({ startTime: "00:00", endTime: "23:59" });
  });
});

describe("applyTravelTimes", () => {
  const proposal = (studentId?: string) => ({
    event: { startTime: "10:00", endTime: "12:00" },
    visit: { studentId, startTime: "10:00", endTime: "12:00", departure: addr("A"), destination: addr("B") },
  }) as unknown as CalendarImportProposal;

  it("sets times and counts failed routes", async () => {
    const ok = await applyTravelTimes([proposal("s1"), proposal()], { prep: 0, post: 0 }, async () => 30);
    expect(ok.proposals[0].visit.startTime).toBe("09:30");
    expect(ok.proposals[0].travelMin).toBe(30);
    expect(ok.proposals[1].travelMin).toBeUndefined();
    const bad = await applyTravelTimes([proposal("s1")], { prep: 0, post: 0 }, async () => null);
    expect(bad.failed).toBe(1);
  });
});

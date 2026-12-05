import { describe, expect, it } from "vitest";
import { applyTravelTimes, travelWindow } from "@/lib/calendar/travel";
import type { CalendarImportProposal } from "@/lib/calendar/types";

const addr = (street: string) => ({ street, postcode: "50667", city: "Köln" });

describe("travelWindow", () => {
  it("adds driving time both ways, rounded outwards to 5 minutes", () => {
    expect(travelWindow("10:00", "12:00", 23)).toEqual({ startTime: "09:35", endTime: "12:25" });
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
    const ok = await applyTravelTimes([proposal("s1"), proposal()], async () => 30);
    expect(ok.proposals[0].visit.startTime).toBe("09:30");
    expect(ok.proposals[0].travelMin).toBe(30);
    expect(ok.proposals[1].travelMin).toBeUndefined();
    const bad = await applyTravelTimes([proposal("s1")], async () => null);
    expect(bad.failed).toBe(1);
  });
});

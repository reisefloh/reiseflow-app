import { describe, expect, it } from "vitest";
import { sameDayPrevious, sortVisits } from "@/lib/db/visits";
import type { Visit } from "@/lib/db/types";

const v = (id: string, date: string, startTime: string): Visit => ({
  id, cycleId: "c", date, startTime, endTime: "23:00", purpose: "Unterrichtsbesuch", vehicle: "car",
  distanceSource: "manual", passengers: 0,
  departure: { street: "a", postcode: "11111", city: "x" },
  destination: { street: id, postcode: "11111", city: "x" },
});

describe("visit helpers", () => {
  it("sorts by date then start time", () => {
    expect(sortVisits([v("c", "2026-02-01", "08:00"), v("b", "2026-01-01", "12:00"), v("a", "2026-01-01", "08:00")]).map((x) => x.id)).toEqual(["a", "b", "c"]);
  });
  it("finds previous same-day visit", () => {
    const list = [v("a", "2026-01-01", "08:00"), v("b", "2026-01-01", "10:00"), v("c", "2026-01-02", "07:00")];
    expect(sameDayPrevious(list, "2026-01-01", "12:00")?.id).toBe("b");
    expect(sameDayPrevious(list, "2026-01-01", "07:00")).toBeUndefined();
    expect(sameDayPrevious(list, "2026-01-01", "12:00", "b")?.id).toBe("a");
    expect(sameDayPrevious(list, "2026-01-03", "12:00")).toBeUndefined();
  });
});

import { describe, expect, it } from "vitest";
import { allowance, endForNewStart, rowCalc, totals } from "@/lib/calc/calc";

describe("endForNewStart", () => {
  it("keeps the duration, falls back to the default, clamps at midnight", () => {
    expect(endForNewStart("09:00", "10:30", "13:00")).toBe("14:30");
    expect(endForNewStart("", "", "13:00", 60)).toBe("14:00");
    expect(endForNewStart("", "", "13:00")).toBeNull();
    expect(endForNewStart("09:00", "17:00", "20:00")).toBe("23:59");
  });
});
import { paginate } from "@/lib/calc/paginate";
import type { Visit } from "@/lib/db/types";

const addr = (street: string) => ({ street, postcode: "11111", city: "Teststadt" });
const v = (date: string, startTime: string, endTime: string, distanceKm: number, extra: Partial<Visit> = {}): Visit => ({
  id: date + startTime, cycleId: "c", date, startTime, endTime, distanceKm, distanceSource: "computed",
  purpose: "Unterrichtsbesuch", vehicle: "car", passengers: 0, departure: addr("A 1"), destination: addr("B 2"), ...extra,
});

// fake data shaped like the official sample: 4 rows, car, no passengers
const sample = [
  v("2026-06-24", "06:00", "09:30", 134),
  v("2026-06-24", "09:30", "14:00", 70),
  v("2026-06-22", "09:30", "13:30", 32),
  v("2026-06-26", "07:15", "11:00", 10),
];

describe("allowance", () => {
  it("boundaries", () => {
    expect(allowance(8 * 60)).toBe(0);
    expect(allowance(8 * 60 + 1)).toBe(6);
    expect(allowance(11 * 60)).toBe(6);
    expect(allowance(11 * 60 + 1)).toBe(12);
  });
});

describe("totals", () => {
  it("sample submission", () => {
    const t = totals(sample.map(rowCalc));
    expect(t.carKm).toBe(246);
    expect(t.carAmount).toBe(86.1);
    expect(t.allowance).toBe(0);
    expect(t.payout).toBe(86.1);
  });
  it("mixes all components", () => {
    const rows = [
      v("2026-06-01", "07:00", "16:00", 100, { passengers: 2, passengerKm: 40, publicTransportCost: 3.5, otherCost: 2 }),
      v("2026-06-02", "08:00", "10:00", 20, { vehicle: "two-wheeler" }),
    ].map(rowCalc);
    const t = totals(rows);
    expect(t.passengerComp).toBe(4); // 2 × 40 × 0.05
    expect(t.carAmount).toBe(35);
    expect(t.twoWheelerAmount).toBe(4.6);
    expect(t.allowance).toBe(6); // 9 h
    expect(t.payout).toBe(4 + 35 + 4.6 + 3.5 + 6 + 2);
  });
});

describe("paginate", () => {
  it("18 rows per page, sorted, per-page totals", () => {
    const many = Array.from({ length: 25 }, (_, i) => v(`2026-06-${String(25 - i).padStart(2, "0")}`, "08:00", "09:00", 10));
    const pages = paginate(many);
    expect(pages.map((p) => p.visits.length)).toEqual([18, 7]);
    expect(pages[0].visits[0].date).toBe("2026-06-01");
    expect(pages[0].totals.carKm).toBe(180);
    expect(pages[1].totals.carKm).toBe(70);
  });
});

import { describe, expect, it } from "vitest";
import { addressKey, isValidKm, roundTripKm } from "@/lib/distance/distance";

describe("distance", () => {
  it("rounds round trip up", () => {
    expect(roundTripKm(66.8)).toBe(134);
    expect(roundTripKm(66.71)).toBe(134);
    expect(roundTripKm(66.5)).toBe(133);
    expect(roundTripKm(5)).toBe(10);
    expect(roundTripKm(0.2)).toBe(1);
  });
  it("range check", () => {
    expect(isValidKm(0)).toBe(false);
    expect(isValidKm(1)).toBe(true);
    expect(isValidKm(2000)).toBe(true);
    expect(isValidKm(2001)).toBe(false);
  });
  it("normalizes keys", () => {
    expect(addressKey({ street: " Otto-Hahn-Str.  37", postcode: "44227", city: "Dortmund" })).toBe(
      addressKey({ street: "otto-hahn-str. 37", postcode: "44227", city: "DORTMUND" }),
    );
  });
});

import { describe, expect, it } from "vitest";
import {
  bicSchema,
  isBankComplete,
  cycleSchema,
  ibanSchema,
  addressSchema,
  visitSchema,
} from "@/lib/validation/schemas";

const base = {
  date: "2026-03-10",
  purpose: "Unterrichtsbesuch" as const,
  startTime: "08:00",
  endTime: "11:00",
  vehicle: "car" as const,
  distanceKm: 10,
  passengers: 0,
};
const ok = (o: object) => visitSchema.safeParse({ ...base, ...o }).success;

describe("visit validation", () => {
  it("accepts base", () => expect(ok({})).toBe(true));
  it("purpose enum", () => expect(ok({ purpose: "Urlaub" })).toBe(false));
  it("date boundary", () => {
    expect(ok({ date: "2021-12-31" })).toBe(false);
    expect(ok({ date: "2022-01-01" })).toBe(true);
  });
  it("km boundaries", () => {
    expect(ok({ distanceKm: 0 })).toBe(false);
    expect(ok({ distanceKm: 1 })).toBe(true);
    expect(ok({ distanceKm: 2000 })).toBe(true);
    expect(ok({ distanceKm: 2001 })).toBe(false);
    expect(ok({ distanceKm: 1.5 })).toBe(false);
  });
  it("passengers 0..10 and km needed", () => {
    expect(ok({ passengers: 11 })).toBe(false);
    expect(ok({ passengers: -1 })).toBe(false);
    expect(ok({ passengers: 2 })).toBe(false);
    expect(ok({ passengers: 2, passengerKm: 30 })).toBe(true);
    expect(ok({ passengers: 2, passengerKm: 0 })).toBe(false);
    expect(ok({ passengers: 2, passengerKm: 2001 })).toBe(false);
  });
  it("cost boundaries", () => {
    expect(ok({ otherCost: 0 })).toBe(false);
    expect(ok({ otherCost: 0.01 })).toBe(true);
    expect(ok({ otherCost: 999.99 })).toBe(true);
    expect(ok({ otherCost: 1000 })).toBe(false);
    expect(ok({ publicTransportCost: 1000 })).toBe(false);
  });
  it("end after start", () => {
    expect(ok({ endTime: "08:00" })).toBe(false);
    expect(ok({ endTime: "07:00" })).toBe(false);
  });
});

describe("other validation", () => {
  it("postcode 5 digits", () => {
    const a = { street: "x 1", city: "y" };
    expect(addressSchema.safeParse({ ...a, postcode: "4422" }).success).toBe(false);
    expect(addressSchema.safeParse({ ...a, postcode: "44227" }).success).toBe(true);
  });
  it("iban checksum", () => {
    expect(ibanSchema.safeParse("DE89 3704 0044 0532 0130 00").success).toBe(true);
    expect(ibanSchema.safeParse("DE89 3704 0044 0532 0130 01").success).toBe(false);
  });
  it("bic length", () => {
    expect(bicSchema.safeParse("COBADEFF").success).toBe(true);
    expect(bicSchema.safeParse("COBADEFFXXX").success).toBe(true);
    expect(bicSchema.safeParse("COBADEF").success).toBe(false);
  });
  it("cycle end after start", () => {
    expect(
      cycleSchema.safeParse({ name: "k", startDate: "2026-02-01", endDate: "2026-01-01" }).success,
    ).toBe(false);
  });
});

describe("isBankComplete", () => {
  it("is false for skipped or partial bank data and true for valid data", () => {
    expect(isBankComplete({ bankName: "", iban: "", bic: "" })).toBe(false);
    expect(isBankComplete({ bankName: "Bank", iban: "", bic: "" })).toBe(false);
    expect(isBankComplete({ bankName: "Sparkasse", iban: "DE89 3704 0044 0532 0130 00", bic: "COBADEFFXXX" })).toBe(true);
  });
});

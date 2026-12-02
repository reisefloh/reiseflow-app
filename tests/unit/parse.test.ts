import { describe, expect, it } from "vitest";
import { parseDate, parseTime } from "@/lib/calc/parse";

describe("parseTime", () => {
  it.each([["0830", "08:30"], ["830", "08:30"], ["8", "08:00"], ["8:30", "08:30"], ["8.30", "08:30"], ["1730", "17:30"]])("%s", (i, o) => expect(parseTime(i)).toBe(o));
  it.each(["", "2460", "25", "abc", "8:75"])("rejects %s", (i) => expect(parseTime(i)).toBeNull());
});

describe("parseDate", () => {
  const today = new Date(2026, 11, 2);
  it.each([["5.12.", "2026-12-05"], ["5.12", "2026-12-05"], ["05.12.2026", "2026-12-05"], ["5.12.27", "2027-12-05"], ["0512", "2026-12-05"]])("%s", (i, o) => expect(parseDate(i, today)).toBe(o));
  it.each(["", "31.02.", "32.1.", "abc"])("rejects %s", (i) => expect(parseDate(i, today)).toBeNull());
});

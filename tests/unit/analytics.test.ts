import { describe, expect, it } from "vitest";
import { createClientSignature } from "@/lib/analytics/client-signature";
import { summarize } from "@/lib/analytics/storage";
import { CLIENT_SIGNATURE_PATTERN } from "@/lib/analytics/types";

describe("analytics", () => {
  it("creates a stable anonymous signature", async () => {
    const a = await createClientSignature("x");
    expect(a).toBe(await createClientSignature("x"));
    expect(a).not.toBe(await createClientSignature("y"));
    expect(a).toMatch(CLIENT_SIGNATURE_PATTERN);
  });

  it("summarizes unique installations, versions and trend", () => {
    const now = new Date("2026-12-06T12:00:00Z");
    const rec = (s: string, t: string, v = "1") => ({ clientSignature: s, timestamp: t, appVersion: v });
    const out = summarize(
      [rec("sig_a", "2026-11-01T10:00:00Z"), rec("sig_a", "2026-12-06T10:00:00Z"), rec("sig_b", "2026-12-06T09:00:00Z", "2"), rec("sig_b", "2026-12-06T11:00:00Z", "2")],
      30,
      now,
    );
    expect(out.uniqueInstallations).toBe(2);
    expect(out.uniqueInstallationsToday).toBe(2);
    expect(out.totalActivity).toEqual({ today: 3, week: 3, month: 3 });
    expect(out.appVersions).toEqual({ "1": 1, "2": 1 });
    expect(out.trend).toEqual({ new: 1, returning: 1 });
  });
});

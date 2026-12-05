import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db/db";
import { deleteAll } from "@/lib/backup/backup";
import { createDefaultCycle, currentIntake, intakeEnd } from "@/lib/db/cycle";

beforeEach(() => deleteAll());

describe("createDefaultCycle", () => {
  it("creates the current intake cycle once", async () => {
    await createDefaultCycle();
    await createDefaultCycle();
    const cycles = await db.cycles.toArray();
    expect(cycles).toHaveLength(1);
    expect(cycles[0]).toMatchObject({ active: true, startDate: currentIntake(), endDate: intakeEnd(currentIntake()) });
  });
  it("uses the chosen period", async () => {
    await createDefaultCycle({ startDate: "2025-11-01", endDate: "2027-04-30" });
    expect(await db.cycles.toArray()).toMatchObject([{ startDate: "2025-11-01", endDate: "2027-04-30", name: "Durchgang 11/2025" }]);
  });
  it("leaves an existing cycle alone", async () => {
    await db.cycles.add({ id: "c1", name: "K", startDate: "2026-01-01", endDate: "2027-06-01", active: true });
    await createDefaultCycle();
    expect(await db.cycles.count()).toBe(1);
  });
});

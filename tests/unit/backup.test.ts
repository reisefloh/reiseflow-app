import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db/db";
import { deleteAll, exportAll, importAll } from "@/lib/backup/backup";

beforeEach(() => deleteAll());

describe("backup", () => {
  it("round trips and deletes", async () => {
    await db.profile.put({ id: "profile", fullName: "Test Person", setupComplete: true } as never);
    await db.cycles.add({ id: "c1", name: "K", startDate: "2026-01-01", endDate: "2027-06-01", active: true });
    const json = await exportAll();
    await deleteAll();
    expect(await db.cycles.count()).toBe(0);
    await importAll(json);
    expect((await db.profile.get("profile"))?.fullName).toBe("Test Person");
    expect(await db.cycles.count()).toBe(1);
  });
  it("limited depth leaves other tables untouched on import", async () => {
    await db.profile.put({ id: "profile", fullName: "Test Person", setupComplete: true } as never);
    await db.cycles.add({ id: "c1", name: "K", startDate: "2026-01-01", endDate: "2027-06-01", active: true });
    const json = await exportAll("settings");
    expect(JSON.parse(json).cycles).toBeUndefined();
    await importAll(json);
    expect(await db.cycles.count()).toBe(1);
  });
  it("rejects invalid files", async () => {
    await expect(importAll("nope")).rejects.toThrow();
    await expect(importAll(JSON.stringify({ app: "x" }))).rejects.toThrow();
  });
});

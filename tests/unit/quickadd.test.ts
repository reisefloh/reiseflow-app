import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db/db";
import { deleteAll } from "@/lib/backup/backup";
import { createVisits } from "@/lib/db/visits";
import { saveProfile } from "@/lib/db/profile";

const addr = (street: string) => ({ street, postcode: "44227", city: "Dortmund" });
const fetcher = async () => 66.8;

beforeEach(async () => {
  await deleteAll();
  await db.startLocations.add({ id: "home", kind: "home", name: "Zuhause", address: addr("Heim 1") });
  await saveProfile({
    defaultStartLocationId: "home",
    defaultDurations: { Unterrichtsbesuch: 180 },
  });
  await db.cycles.add({ id: "c", name: "K", startDate: "2026-01-01", endDate: "2027-06-01", active: true });
  await db.schools.add({ id: "s", cycleId: "c", name: "Schule", address: addr("Schulweg 2") });
  await db.students.add({ id: "st", cycleId: "c", name: "Anna", schoolId: "s" });
});

describe("quick add / multi date", () => {
  it("fills defaults and computed distance", async () => {
    const { created } = await createVisits({ studentId: "st", dates: ["2026-03-10"], startTime: "08:00" }, fetcher);
    expect(created[0]).toMatchObject({
      startTime: "08:00",
      endTime: "11:00",
      distanceKm: 134,
      distanceSource: "computed",
      destination: addr("Schulweg 2"),
      departure: addr("Heim 1"),
    });
  });
  it("creates one visit per date without duplicates", async () => {
    await createVisits({ studentId: "st", dates: ["2026-03-10"], startTime: "08:00" }, fetcher);
    const r = await createVisits({ studentId: "st", dates: ["2026-03-10", "2026-03-11", "2026-03-11"], startTime: "08:00" }, fetcher);
    expect(r.created.map((v) => v.date)).toEqual(["2026-03-11"]);
    expect(r.skipped).toEqual(["2026-03-10"]);
    expect(await db.visits.count()).toBe(2);
  });
  it("changing the default does not alter past visits", async () => {
    await createVisits({ studentId: "st", dates: ["2026-03-10"], startTime: "08:00" }, fetcher);
    await db.startLocations.add({ id: "z", kind: "zfsl", name: "ZfsL", address: addr("Otto-Hahn-Str. 37") });
    await saveProfile({ defaultStartLocationId: "z" });
    expect((await db.visits.toArray())[0].departure.street).toBe("Heim 1");
  });
  it("chains only confirmed dates from the previous same-day visit", async () => {
    await db.schools.add({ id: "s2", cycleId: "c", name: "Zweite", address: addr("Anderweg 9") });
    await db.students.add({ id: "st2", cycleId: "c", name: "Ben", schoolId: "s2" });
    await createVisits({ studentId: "st", dates: ["2026-03-10", "2026-03-12"], startTime: "08:00", endTime: "09:30" }, fetcher);
    const r = await createVisits(
      { studentId: "st2", dates: ["2026-03-10", "2026-03-12"], startTime: "10:00", endTime: "12:00", chainDates: ["2026-03-10"] },
      async () => 10.2,
    );
    const [chained, plain] = r.created;
    expect(chained.departure).toEqual(addr("Schulweg 2"));
    expect(chained.distanceKm).toBe(21);
    expect(plain.departure).toEqual(addr("Heim 1"));
  });
  it("falls back to manual when routing fails", async () => {
    const { created } = await createVisits({ studentId: "st", dates: ["2026-04-01"], startTime: "08:00" }, async () => {
      throw new Error("down");
    });
    expect(created[0].distanceKm).toBeUndefined();
    expect(created[0].distanceSource).toBe("manual");
  });
});

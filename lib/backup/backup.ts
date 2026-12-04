import { z } from "zod";
import { db } from "@/lib/db/db";

const TABLES = ["profile", "startLocations", "cycles", "schools", "students", "visits", "routeCache", "calendarAliases"] as const;
const rec = z.object({}).passthrough();

const backupSchema = z.object({
  app: z.literal("sheet-filler"),
  version: z.literal(1),
  profile: z.array(rec.extend({ id: z.literal("profile") })),
  startLocations: z.array(rec.extend({ id: z.string() })),
  cycles: z.array(rec.extend({ id: z.string() })),
  schools: z.array(rec.extend({ id: z.string() })),
  students: z.array(rec.extend({ id: z.string() })),
  visits: z.array(rec.extend({ id: z.string() })),
  routeCache: z.array(rec.extend({ key: z.string() })),
  calendarAliases: z.array(rec.extend({ key: z.string() })).default([]),
});

export async function exportAll(): Promise<string> {
  const out: Record<string, unknown> = { app: "sheet-filler", version: 1 };
  for (const t of TABLES) out[t] = await db[t].toArray();
  return JSON.stringify(out, null, 2);
}

export async function importAll(json: string): Promise<void> {
  let data: unknown;
  try {
    data = JSON.parse(json);
  } catch {
    throw new Error("Die Datei konnte nicht gelesen werden.");
  }
  const r = backupSchema.safeParse(data);
  if (!r.success) throw new Error("Das ist keine gültige Sicherungsdatei.");
  await db.transaction("rw", TABLES.map((t) => db[t]), async () => {
    for (const t of TABLES) {
      await db[t].clear();
      await (db[t] as import("dexie").Table).bulkPut(r.data[t] as unknown[]);
    }
  });
}

export async function deleteAll(): Promise<void> {
  await db.transaction("rw", TABLES.map((t) => db[t]), async () => {
    for (const t of TABLES) await db[t].clear();
  });
}

/** Back to a fresh install: all data plus the locally stored preferences. */
export async function resetToVanilla(): Promise<void> {
  await deleteAll();
  for (const key of Object.keys(localStorage)) {
    if (key.startsWith("rka-") || key.startsWith("calendar-import-")) localStorage.removeItem(key);
  }
}

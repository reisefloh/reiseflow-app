import { appendFile, mkdir, readFile } from "node:fs/promises";
import path from "node:path";
import type { AnalyticsRecord, AnalyticsSummary } from "./types";

const DAY = 24 * 60 * 60 * 1000;

function file(): string {
  return path.join(process.env.ANALYTICS_DIR ?? "/app/data", "analytics.jsonl");
}

export async function appendRecord(record: AnalyticsRecord): Promise<void> {
  await mkdir(path.dirname(file()), { recursive: true });
  await appendFile(file(), JSON.stringify(record) + "\n");
}

export async function readRecords(): Promise<AnalyticsRecord[]> {
  let content: string;
  try {
    content = await readFile(file(), "utf-8");
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw e;
  }
  const records: AnalyticsRecord[] = [];
  for (const line of content.split("\n")) {
    if (!line) continue;
    try {
      records.push(JSON.parse(line));
    } catch {
      // skip a corrupted/partial line
    }
  }
  return records;
}

export function summarize(records: AnalyticsRecord[], days: number, now = new Date()): AnalyticsSummary {
  const startOfToday = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const since = (n: number) => startOfToday - (n - 1) * DAY;
  const inRange = (from: number) => records.filter((r) => Date.parse(r.timestamp) >= from);
  const unique = (rs: AnalyticsRecord[]) => new Set(rs.map((r) => r.clientSignature));

  const windowStart = since(days);
  const window = inRange(windowStart);
  const today = inRange(since(1));
  const week = inRange(since(7));
  const month = inRange(since(30));

  const firstSeen = new Map<string, number>();
  for (const r of records) {
    const t = Date.parse(r.timestamp);
    const prev = firstSeen.get(r.clientSignature);
    if (prev === undefined || t < prev) firstSeen.set(r.clientSignature, t);
  }
  const sigs = unique(window);
  let isNew = 0;
  for (const s of sigs) if ((firstSeen.get(s) ?? 0) >= windowStart) isNew++;

  const versionSigs = new Map<string, Set<string>>();
  for (const r of window) {
    const set = versionSigs.get(r.appVersion) ?? new Set<string>();
    set.add(r.clientSignature);
    versionSigs.set(r.appVersion, set);
  }

  return {
    days,
    uniqueInstallations: sigs.size,
    uniqueInstallationsToday: unique(today).size,
    uniqueInstallationsWeek: unique(week).size,
    uniqueInstallationsMonth: unique(month).size,
    totalActivity: { today: today.length, week: week.length, month: month.length },
    appVersions: Object.fromEntries([...versionSigs].map(([v, s]) => [v, s.size])),
    trend: { new: isNew, returning: sigs.size - isNew },
  };
}

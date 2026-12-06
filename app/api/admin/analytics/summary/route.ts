import { timingSafeEqual } from "node:crypto";
import { connection } from "next/server";
import { readRecords, summarize } from "@/lib/analytics/storage";

function authorized(request: Request): boolean {
  const expected = process.env.ANALYTICS_ADMIN_TOKEN;
  if (!expected) return false;
  const header = request.headers.get("authorization");
  const given = header?.startsWith("Bearer ") ? header.slice(7) : (request.headers.get("x-admin-token") ?? "");
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function GET(request: Request) {
  await connection();
  if (!authorized(request)) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const raw = Number(new URL(request.url).searchParams.get("days") ?? 30);
  const days = Number.isFinite(raw) ? Math.min(Math.max(Math.floor(raw), 1), 365) : 30;
  return Response.json(summarize(await readRecords(), days));
}

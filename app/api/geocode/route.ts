import { NextResponse } from "next/server";
import { geocode, OrsError } from "@/lib/distance/ors";

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams.get("q")?.trim() ?? "";
  if (q.length < 3) return NextResponse.json({ error: "Suchtext zu kurz" }, { status: 400 });
  try {
    return NextResponse.json({ results: await geocode(q) });
  } catch (e) {
    const status = e instanceof OrsError ? e.status : 502;
    return NextResponse.json({ error: "Adresssuche nicht möglich" }, { status });
  }
}

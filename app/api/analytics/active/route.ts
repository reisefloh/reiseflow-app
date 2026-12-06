import { connection } from "next/server";
import { appendRecord } from "@/lib/analytics/storage";
import { CLIENT_SIGNATURE_HEADER, CLIENT_SIGNATURE_PATTERN } from "@/lib/analytics/types";

// Anonymous activity ping: signature (header), server timestamp, app version. Nothing else is stored.
export async function POST(request: Request) {
  await connection();
  const clientSignature = request.headers.get(CLIENT_SIGNATURE_HEADER) ?? "";
  if (!CLIENT_SIGNATURE_PATTERN.test(clientSignature)) {
    return Response.json({ error: "Invalid client signature" }, { status: 400 });
  }
  let appVersion = "unknown";
  try {
    const body = await request.json();
    if (typeof body?.appVersion === "string" && /^[\w.+-]{1,32}$/.test(body.appVersion)) appVersion = body.appVersion;
  } catch {
    // body is optional
  }
  try {
    await appendRecord({ clientSignature, timestamp: new Date().toISOString(), appVersion });
  } catch {
    return Response.json({ error: "Storage unavailable" }, { status: 500 });
  }
  return Response.json({ ok: true });
}

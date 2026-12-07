import { randomUUID } from "node:crypto";
import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { requestSchema } from "@/lib/schemas/request";
import { retentionDays, uploadDir, uploadLimit } from "@/lib/request-storage";

export async function POST(request: Request) {
  if (request.headers.get("sec-fetch-site") === "cross-site") {
    return Response.json({ error: "Ungültige Anfrage." }, { status: 403 });
  }
  const maxBodySize = uploadLimit() + 64 * 1024;
  const length = Number(request.headers.get("content-length"));
  if (length > maxBodySize) {
    return Response.json({ error: "Datei zu groß (maximal 5 MB)." }, { status: 413 });
  }

  let form: FormData;
  try {
    const reader = request.body?.getReader();
    if (!reader) throw new Error("Missing body");
    const chunks: Uint8Array[] = [];
    let size = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBodySize) {
        await reader.cancel();
        return Response.json({ error: "Datei zu groß (maximal 5 MB)." }, { status: 413 });
      }
      chunks.push(value);
    }
    form = await new Response(Buffer.concat(chunks), {
      headers: { "content-type": request.headers.get("content-type") ?? "" },
    }).formData();
  } catch {
    return Response.json({ error: "Ungültige Anfrage." }, { status: 400 });
  }

  const parsed = requestSchema.safeParse({
    type: form.get("type"),
    message: form.get("message"),
    email: typeof form.get("email") === "string" ? String(form.get("email")).trim() : "",
    attachment: form.get("attachment") ?? undefined,
  });
  if (!parsed.success) {
    return Response.json({ error: parsed.error.issues[0]?.message ?? "Ungültige Eingaben." }, { status: 400 });
  }
  const { type, message, email, attachment } = parsed.data;
  if (attachment && attachment.size > uploadLimit()) {
    return Response.json({ error: "Datei überschreitet die zulässige Größe." }, { status: 400 });
  }

  const id = randomUUID();
  const createdAt = new Date();
  const dir = path.join(uploadDir(), id);
  const requestsDir = path.join(path.dirname(uploadDir()), "requests");
  let downloadUrl: string | undefined;
  let phase = "request storage";
  try {
    if (attachment) {
      phase = "attachment configuration";
      const accessToken = randomUUID();
      const env = process.env;
      if (!env.NEXT_PUBLIC_APP_URL && env.NODE_ENV === "production") {
        throw new Error("Missing public app URL");
      }
      const base = env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
      const url = new URL(`/api/templates/${id}/download`, base);
      if (!["http:", "https:"].includes(url.protocol)) throw new Error("Invalid app URL");
      url.searchParams.set("token", accessToken);
      downloadUrl = url.toString();
      phase = "attachment storage";
      await mkdir(dir, { recursive: true, mode: 0o700 });
      await writeFile(path.join(dir, "attachment"), Buffer.from(await attachment.arrayBuffer()), { mode: 0o600 });
      await writeFile(path.join(dir, "metadata.json"), JSON.stringify({
        originalName: attachment.name,
        mimeType: attachment.type || ({
          pdf: "application/pdf",
          xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          xls: "application/vnd.ms-excel",
        }[attachment.name.split(".").pop()!.toLowerCase()]),
        sizeKB: attachment.size / 1024,
        uploadedAt: createdAt.toISOString(),
        userEmail: email,
        accessToken,
        expiresAt: new Date(createdAt.getTime() + retentionDays() * 86400000).toISOString(),
      }), { mode: 0o600 });
    }
    phase = "request storage";
    await mkdir(requestsDir, { recursive: true, mode: 0o700 });
    await writeFile(path.join(requestsDir, `${id}.json`), JSON.stringify({
      type, message, email, submittedAt: createdAt.toISOString(), downloadUrl,
    }), { mode: 0o600, flag: "wx" });
    return Response.json({ success: true, downloadUrl }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const code = error instanceof Error && "code" in error &&
      typeof error.code === "string" && /^[A-Z0-9_]+$/.test(error.code)
      ? error.code : "UNKNOWN";
    console.error("[api/requests] Save failed:", phase, code);
    if (attachment) await rm(dir, { recursive: true, force: true }).catch(() => {});
    return Response.json({ error: "Die Anfrage konnte nicht gespeichert werden." }, { status: 500 });
  }
}

import { timingSafeEqual } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { uploadDir } from "@/lib/request-storage";

export const runtime = "nodejs";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const token = new URL(request.url).searchParams.get("token");
  if (!token) return new Response("Kein Zugriffs-Token", { status: 401 });
  const { id } = await params;
  if (!uuid.test(id)) return new Response("Nicht gefunden", { status: 404 });

  try {
    const dir = path.join(uploadDir(), id);
    const metadata = JSON.parse(await readFile(path.join(dir, "metadata.json"), "utf8"));
    if (!uuid.test(token) || typeof metadata.accessToken !== "string" ||
        !uuid.test(metadata.accessToken) ||
        !timingSafeEqual(Buffer.from(token), Buffer.from(metadata.accessToken))) {
      return new Response("Ungültiger Token", { status: 403 });
    }
    const expiresAt = Date.parse(metadata.expiresAt);
    if (!Number.isFinite(expiresAt) || Date.now() >= expiresAt) {
      return new Response("Datei abgelaufen", { status: 410 });
    }
    const data = await readFile(path.join(dir, "attachment"));
    const filename = encodeURIComponent(String(metadata.originalName)).replace(/['()*]/g, (c) =>
      `%${c.charCodeAt(0).toString(16).toUpperCase()}`,
    );
    return new Response(data, {
      headers: {
        "Content-Type": metadata.mimeType,
        "Content-Disposition": `attachment; filename="download"; filename*=UTF-8''${filename}`,
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": "no-referrer",
      },
    });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return new Response("Nicht gefunden", { status: 404 });
    return new Response("Server-Fehler", { status: 500 });
  }
}

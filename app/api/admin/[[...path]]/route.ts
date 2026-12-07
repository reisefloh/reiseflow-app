import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { GET as download } from "@/app/api/templates/[id]/download/route";
import { uploadDir } from "@/lib/request-storage";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const cookieName = "reisefloh_admin";
const lifetime = 8 * 60 * 60 * 1000;
const lockDuration = 15 * 60 * 1000;
const maxFailures = 5;

// One instance is deployed. Sessions and the shared failure counter deliberately reset on restart.
const state = { sessions: new Map<string, { expires: number; passwordHash: string }>(), failures: 0, lockedUntil: 0 };
const headers = {
  "Cache-Control": "private, no-store, max-age=0",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
  "X-Robots-Tag": "noindex, nofollow",
  "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'",
};

function hash(value: string) {
  return createHash("sha256").update(value).digest();
}

function configuredPassword() {
  const password = process.env.ADMIN_PASSWORD;
  return password && password.length >= 10 && password.length <= 1024 ? password : undefined;
}

function authorized(request: Request) {
  const password = configuredPassword();
  if (!password) return false;
  const token = request.headers.get("cookie")?.split(";").map((part) => part.trim())
    .find((part) => part.startsWith(`${cookieName}=`))?.slice(cookieName.length + 1);
  if (!token || !/^[0-9a-f]{64}$/.test(token)) return false;
  const session = state.sessions.get(token);
  if (!session) return false;
  if (session.expires <= Date.now() || session.passwordHash !== hash(password).toString("hex")) {
    state.sessions.delete(token);
    return false;
  }
  return true;
}

function json(body: unknown, status = 200, setCookie?: string) {
  return Response.json(body, { status, headers: { ...headers, ...(setCookie ? { "Set-Cookie": setCookie } : {}) } });
}

function redirect(location: string) {
  return new Response(null, { status: 303, headers: { ...headers, Location: location } });
}

function cookie(value: string, age: number) {
  return `${cookieName}=${value}; Path=/api/admin; HttpOnly; SameSite=Strict; Max-Age=${age}${process.env.NODE_ENV === "production" ? "; Secure" : ""}`;
}

function sameOrigin(request: Request) {
  const site = request.headers.get("sec-fetch-site");
  if (site === "cross-site" || site === "same-site") return false;
  // Browser-set and not forgeable by page scripts; works even when the tunnel rewrites the Host header.
  if (site === "same-origin") return true;
  try {
    const origin = new URL(request.headers.get("origin") ?? "");
    const host = (request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? new URL(request.url).host).split(",")[0].trim();
    return (process.env.NODE_ENV !== "production" || origin.protocol === "https:") && origin.host === host;
  } catch {
    return false;
  }
}

type StoredRequest = { type: string; message: string; email: string; submittedAt: string; downloadUrl?: string };
type Review = { read: boolean; done: boolean };

const requestsDir = () => path.join(path.dirname(uploadDir()), "requests");
const reviewDir = () => path.join(path.dirname(uploadDir()), "admin-state");

async function readReview(id: string): Promise<Review> {
  try {
    const data = JSON.parse(await readFile(path.join(reviewDir(), `${id}.json`), "utf8")) as Partial<Review>;
    return { read: data.read === true, done: data.done === true };
  } catch {
    return { read: false, done: false };
  }
}

async function readRequest(id: string): Promise<StoredRequest | null> {
  if (!uuid.test(id)) return null;
  try {
    const data: unknown = JSON.parse(await readFile(path.join(requestsDir(), `${id}.json`), "utf8"));
    if (!data || typeof data !== "object") return null;
    const item = data as Record<string, unknown>;
    if (typeof item.type !== "string" || typeof item.message !== "string" ||
        typeof item.email !== "string" || typeof item.submittedAt !== "string" ||
        (item.downloadUrl !== undefined && typeof item.downloadUrl !== "string")) return null;
    return item as StoredRequest;
  } catch {
    return null;
  }
}

function attachmentToken(item: StoredRequest, id: string) {
  if (!item.downloadUrl) return null;
  try {
    const url = new URL(item.downloadUrl, "http://localhost");
    const token = url.searchParams.get("token");
    return url.pathname === `/api/templates/${id}/download` && token && uuid.test(token) ? token : null;
  } catch {
    return null;
  }
}

async function view(id: string) {
  const item = await readRequest(id);
  if (!item) return null;
  return {
    id, type: item.type, message: item.message, email: item.email, submittedAt: item.submittedAt,
    hasAttachment: attachmentToken(item, id) !== null, ...(await readReview(id)),
  };
}

type Context = { params: Promise<{ path?: string[] }> };

export async function GET(request: Request, { params }: Context) {
  // Reading request headers makes this a request-time handler with Cache Components enabled.
  const parts = (await params).path ?? [];
  // Old bookmarks: send browsers to the React admin page.
  if (parts.length === 0 && request.headers.get("accept")?.includes("text/html")) return redirect("/admin");
  if (!configuredPassword()) return json({ error: "Admin ist nicht konfiguriert." }, 503);
  if (!authorized(request)) return json({ error: "Nicht angemeldet." }, 401);
  if (parts.length === 0) {
    let files: string[];
    try {
      files = await readdir(requestsDir());
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") files = [];
      else return json({ error: "Anfragen konnten nicht gelesen werden." }, 500);
    }
    const ids = files.filter((file) => file.endsWith(".json") && uuid.test(file.slice(0, -5))).map((file) => file.slice(0, -5));
    const records = await Promise.all(ids.map((id) => view(id)));
    const requests = records.filter((r) => r !== null).sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
    return json({ requests, invalid: records.length - requests.length });
  }
  const id = parts[0];
  if (!uuid.test(id) || parts.length > 2 || (parts.length === 2 && parts[1] !== "attachment")) return json({ error: "Nicht gefunden." }, 404);
  const item = await readRequest(id);
  if (!item) return json({ error: "Anfrage nicht gefunden oder ungültig." }, 404);
  if (parts.length === 1) return json(await view(id));
  const token = attachmentToken(item, id);
  if (!token) return json({ error: "Anhang nicht verfügbar." }, 404);
  const url = new URL(`http://localhost/api/templates/${id}/download`);
  url.searchParams.set("token", token);
  const response = await download(new Request(url), { params: Promise.resolve({ id }) });
  const responseHeaders = new Headers(response.headers);
  for (const [key, value] of Object.entries(headers)) responseHeaders.set(key, value);
  return new Response(response.body, { status: response.status, headers: responseHeaders });
}

async function readBody(request: Request, limit: number) {
  const reader = request.body?.getReader();
  if (!reader) return null;
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) { await reader.cancel(); return null; }
    chunks.push(value);
  }
  return Buffer.concat(chunks).toString("utf8");
}

export async function POST(request: Request, { params }: Context) {
  if (!configuredPassword()) return json({ error: "Admin ist nicht konfiguriert." }, 503);
  if (!sameOrigin(request)) return json({ error: "Ungültige Anfrage." }, 403);
  const parts = (await params).path ?? [];
  if (parts.length === 1 && parts[0] === "logout") {
    const token = request.headers.get("cookie")?.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${cookieName}=`))?.slice(cookieName.length + 1);
    if (token) state.sessions.delete(token);
    return json({ ok: true }, 200, cookie("", 0));
  }
  if (parts.length === 2 && parts[1] === "review" && uuid.test(parts[0])) {
    if (!authorized(request)) return json({ error: "Nicht angemeldet." }, 401);
    if (!(await readRequest(parts[0]))) return json({ error: "Anfrage nicht gefunden." }, 404);
    let patch: Partial<Review>;
    try {
      patch = JSON.parse((await readBody(request, 1024)) ?? "");
    } catch {
      return json({ error: "Ungültige Anfrage." }, 400);
    }
    const next = { ...(await readReview(parts[0])) };
    if (typeof patch.read === "boolean") next.read = patch.read;
    if (typeof patch.done === "boolean") next.done = patch.done;
    await mkdir(reviewDir(), { recursive: true });
    await writeFile(path.join(reviewDir(), `${parts[0]}.json`), JSON.stringify(next));
    return json(next);
  }
  if (parts.length !== 1 || parts[0] !== "login") return json({ error: "Nicht gefunden." }, 404);
  if (state.lockedUntil > Date.now()) return json({ error: "Zu viele Fehlversuche. Bitte später erneut versuchen." }, 429);
  if (state.lockedUntil) { state.failures = 0; state.lockedUntil = 0; }
  if (!request.headers.get("content-type")?.startsWith("application/x-www-form-urlencoded")) return json({ error: "Ungültige Anfrage." }, 400);
  const body = await readBody(request, 4096);
  if (body === null) return json({ error: "Ungültige Anfrage." }, 400);
  // Other requests may have reached the limit while this body was being read.
  if (state.lockedUntil > Date.now()) return json({ error: "Zu viele Fehlversuche. Bitte später erneut versuchen." }, 429);
  const password = new URLSearchParams(body).get("password") ?? "";
  if (!timingSafeEqual(hash(password), hash(configuredPassword()!))) {
    if (++state.failures >= maxFailures) state.lockedUntil = Date.now() + lockDuration;
    return state.lockedUntil
      ? json({ error: "Zu viele Fehlversuche. Bitte später erneut versuchen." }, 429)
      : json({ error: "Anmeldung fehlgeschlagen." }, 401);
  }
  state.failures = 0;
  for (const [token, session] of state.sessions) if (session.expires <= Date.now()) state.sessions.delete(token);
  if (state.sessions.size >= 100) state.sessions.delete(state.sessions.keys().next().value!);
  const token = randomBytes(32).toString("hex");
  state.sessions.set(token, { expires: Date.now() + lifetime, passwordHash: hash(configuredPassword()!).toString("hex") });
  return json({ ok: true }, 200, cookie(token, lifetime / 1000));
}

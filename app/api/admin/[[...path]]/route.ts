import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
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
  "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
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

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

function page(title: string, content: string, status = 200, extra?: HeadersInit) {
  return new Response(`<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escapeHtml(title)}</title><style>body{font:1rem system-ui;max-width:60rem;margin:2rem auto;padding:0 1rem;line-height:1.5}pre{white-space:pre-wrap;overflow-wrap:anywhere;font:inherit}li{margin:1rem 0}input,button{font:inherit;padding:.5rem}a{overflow-wrap:anywhere}</style></head><body><main>${content}</main></body></html>`, {
    status, headers: { ...headers, "Content-Type": "text/html; charset=utf-8", ...extra },
  });
}

function login(message = "", status = 200) {
  return page("Admin-Anmeldung", `<h1>Admin-Anmeldung</h1>${message ? `<p role="alert">${escapeHtml(message)}</p>` : ""}<form method="post" action="/api/admin/login"><label>Passwort <input type="password" name="password" autocomplete="current-password" required maxlength="1024"></label> <button type="submit">Anmelden</button></form>`, status);
}

function redirect(location: string, setCookie?: string) {
  return new Response(null, { status: 303, headers: { ...headers, Location: location, ...(setCookie ? { "Set-Cookie": setCookie } : {}) } });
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

async function readRequest(id: string): Promise<StoredRequest | null> {
  if (!uuid.test(id)) return null;
  try {
    const data: unknown = JSON.parse(await readFile(path.join(path.dirname(uploadDir()), "requests", `${id}.json`), "utf8"));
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

const toolbar = `<p><a href="/api/admin">Alle Anfragen</a></p><form method="post" action="/api/admin/logout"><button type="submit">Abmelden</button></form>`;
type Context = { params: Promise<{ path?: string[] }> };

export async function GET(request: Request, { params }: Context) {
  // Reading request headers makes this a request-time handler with Cache Components enabled.
  if (!configuredPassword()) return page("Admin deaktiviert", "<h1>Admin ist nicht konfiguriert.</h1>", 503);
  if (!authorized(request)) return login();
  const parts = (await params).path ?? [];
  if (parts.length === 0) {
    let files: string[];
    try {
      files = await readdir(path.join(path.dirname(uploadDir()), "requests"));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") files = [];
      else return page("Fehler", `${toolbar}<p>Anfragen konnten nicht gelesen werden.</p>`, 500);
    }
    const ids = files.filter((file) => file.endsWith(".json") && uuid.test(file.slice(0, -5))).map((file) => file.slice(0, -5));
    const records = await Promise.all(ids.map(async (id) => ({ id, item: await readRequest(id) })));
    records.sort((a, b) => (b.item?.submittedAt ?? "").localeCompare(a.item?.submittedAt ?? ""));
    const list = records.filter((record) => record.item).map(({ id, item }) =>
      `<li><a href="/api/admin/${id}">${escapeHtml(item!.type)} – ${escapeHtml(item!.submittedAt)}</a><br>${escapeHtml(item!.message.slice(0, 100))}</li>`).join("");
    const invalid = records.length - records.filter((record) => record.item).length;
    return page("Anfragen", `<h1>Anfragen</h1>${toolbar}${invalid ? `<p>${invalid} ungültige Anfrage(n) übersprungen.</p>` : ""}${list ? `<ul>${list}</ul>` : "<p>Keine Anfragen vorhanden.</p>"}`);
  }
  const id = parts[0];
  if (!uuid.test(id) || parts.length > 2 || (parts.length === 2 && parts[1] !== "attachment")) return page("Nicht gefunden", "<h1>Nicht gefunden</h1>", 404);
  const item = await readRequest(id);
  if (!item) return page("Nicht gefunden", `${toolbar}<h1>Anfrage nicht gefunden oder ungültig</h1>`, 404);
  const token = attachmentToken(item, id);
  if (parts.length === 2) {
    if (!token) return page("Nicht gefunden", "<h1>Anhang nicht verfügbar</h1>", 404);
    const url = new URL(`http://localhost/api/templates/${id}/download`);
    url.searchParams.set("token", token);
    const response = await download(new Request(url), { params: Promise.resolve({ id }) });
    const responseHeaders = new Headers(response.headers);
    for (const [key, value] of Object.entries(headers)) responseHeaders.set(key, value);
    return new Response(response.body, { status: response.status, headers: responseHeaders });
  }
  return page("Anfrage", `<h1>Anfrage</h1>${toolbar}<dl><dt>Typ</dt><dd>${escapeHtml(item.type)}</dd><dt>Eingegangen</dt><dd>${escapeHtml(item.submittedAt)}</dd><dt>E-Mail</dt><dd>${escapeHtml(item.email || "Keine Angabe")}</dd><dt>Nachricht</dt><dd><pre>${escapeHtml(item.message)}</pre></dd></dl>${token ? `<p><a href="/api/admin/${id}/attachment">Anhang herunterladen</a> (ggf. abgelaufen)</p>` : "<p>Kein gültiger Anhang verfügbar.</p>"}`);
}

export async function POST(request: Request, { params }: Context) {
  if (!configuredPassword()) return page("Admin deaktiviert", "<h1>Admin ist nicht konfiguriert.</h1>", 503);
  if (!sameOrigin(request)) return page("Ungültige Anfrage", "<h1>Ungültige Anfrage</h1>", 403);
  const parts = (await params).path ?? [];
  if (parts.length !== 1) return page("Nicht gefunden", "<h1>Nicht gefunden</h1>", 404);
  if (parts[0] === "logout") {
    const token = request.headers.get("cookie")?.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${cookieName}=`))?.slice(cookieName.length + 1);
    if (token) state.sessions.delete(token);
    return redirect("/api/admin", cookie("", 0));
  }
  if (parts[0] !== "login") return page("Nicht gefunden", "<h1>Nicht gefunden</h1>", 404);
  if (state.lockedUntil > Date.now()) return login("Zu viele Fehlversuche. Bitte später erneut versuchen.", 429);
  if (state.lockedUntil) { state.failures = 0; state.lockedUntil = 0; }
  if (!request.headers.get("content-type")?.startsWith("application/x-www-form-urlencoded")) return login("Ungültige Anfrage.", 400);
  const reader = request.body?.getReader();
  if (!reader) return login("Ungültige Anfrage.", 400);
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > 4096) { await reader.cancel(); return login("Ungültige Anfrage.", 400); }
    chunks.push(value);
  }
  // Other requests may have reached the limit while this body was being read.
  if (state.lockedUntil > Date.now()) return login("Zu viele Fehlversuche. Bitte später erneut versuchen.", 429);
  const password = new URLSearchParams(Buffer.concat(chunks).toString("utf8")).get("password") ?? "";
  if (!timingSafeEqual(hash(password), hash(configuredPassword()!))) {
    if (++state.failures >= maxFailures) state.lockedUntil = Date.now() + lockDuration;
    return login(state.lockedUntil ? "Zu viele Fehlversuche. Bitte später erneut versuchen." : "Anmeldung fehlgeschlagen.", state.lockedUntil ? 429 : 401);
  }
  state.failures = 0;
  for (const [token, session] of state.sessions) if (session.expires <= Date.now()) state.sessions.delete(token);
  if (state.sessions.size >= 100) state.sessions.delete(state.sessions.keys().next().value!);
  const token = randomBytes(32).toString("hex");
  state.sessions.set(token, { expires: Date.now() + lifetime, passwordHash: hash(configuredPassword()!).toString("hex") });
  return redirect("/api/admin", cookie(token, lifetime / 1000));
}

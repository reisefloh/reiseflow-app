// @vitest-environment node
import { randomUUID } from "node:crypto";
import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const password = "a-strong-password-with-at-least-32-characters";
let root: string;
let admin: typeof import("@/app/api/admin/[[...path]]/route");

const context = (path: string[] = []) => ({ params: Promise.resolve({ path }) });
const get = (path = "/api/admin", cookie = "", extra: HeadersInit = {}) =>
  new Request(`https://example.test${path}`, { headers: { cookie, ...extra } });
const post = (path: string, body = "", cookie = "", origin = "https://example.test") =>
  new Request(`https://example.test/api/admin/${path}`, { method: "POST", headers: {
    origin, cookie, "content-type": "application/x-www-form-urlencoded",
  }, body });
const signIn = () => admin.POST(post("login", new URLSearchParams({ password }).toString()), context(["login"]));

beforeEach(async () => {
  vi.resetModules();
  root = path.join(process.cwd(), `.admin-test-${randomUUID()}`);
  await mkdir(root);
  vi.stubEnv("UPLOAD_DIR", path.join(root, "templates"));
  vi.stubEnv("ADMIN_PASSWORD", password);
  admin = await import("@/app/api/admin/[[...path]]/route");
});

afterEach(async () => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  await rm(root, { recursive: true, force: true });
});

describe("private request admin", () => {
  it("fails closed and enforces authentication for all data routes", async () => {
    const id = randomUUID();
    await mkdir(path.join(root, "requests"));
    await writeFile(path.join(root, "requests", `${id}.json`), JSON.stringify({ type: "bug", message: "private", email: "", submittedAt: "2026" }));
    for (const parts of [[], [id], [id, "attachment"]]) {
      const response = await admin.GET(get(), context(parts));
      const body = await response.text();
      expect(body).not.toContain("private");
      expect(response.status).toBe(401);
      expect(response.headers.get("cache-control")).toContain("no-store");
    }
    expect((await admin.GET(get("/api/admin", "", { accept: "text/html" }), context())).headers.get("location")).toBe("/admin");
    vi.stubEnv("ADMIN_PASSWORD", "");
    expect((await admin.GET(get(), context())).status).toBe(503);
    expect((await signIn()).status).toBe(503);
    vi.stubEnv("ADMIN_PASSWORD", "123456789");
    expect((await admin.GET(get(), context())).status).toBe(503);
    expect((await signIn()).status).toBe(503);
  });

  it("accepts a 10-character password and existing longer passwords for login", async () => {
    for (const candidate of ["1234567890", password, "x".repeat(1024)]) {
      vi.stubEnv("ADMIN_PASSWORD", candidate);
      const signed = await admin.POST(post("login", new URLSearchParams({ password: candidate }).toString()), context(["login"]));
      expect(signed.status).toBe(200);
      const cookie = signed.headers.get("set-cookie")!;
      expect((await (await admin.GET(get("/api/admin", cookie), context())).json()).requests).toEqual([]);
    }
  });

  it("lists and safely renders valid records, skips corrupt records and proxies attachments", async () => {
    const { POST: submit } = await import("@/app/api/requests/route");
    const form = new FormData();
    form.set("type", "bug"); form.set("message", "<script>alert(1)</script>"); form.set("email", "");
    form.set("attachment", new File(["pdf"], "test.pdf", { type: "application/pdf" }));
    const submitted = await submit(new Request("https://example.test/api/requests", { method: "POST", body: form }));
    const { downloadUrl } = await submitted.json();
    const id = new URL(downloadUrl, "https://example.test").pathname.split("/")[3];
    await writeFile(path.join(root, "requests", `${randomUUID()}.json`), "{broken");
    const signed = await signIn();
    const cookie = signed.headers.get("set-cookie")!;
    expect(cookie).toContain("Path=/api/admin;");
    expect(signed.status).toBe(200);
    expect(cookie).toMatch(/HttpOnly; SameSite=Strict; Max-Age=28800/);
    const list = await (await admin.GET(get("/api/admin", cookie), context())).json();
    expect(list.invalid).toBe(1);
    expect(list.requests).toHaveLength(1);
    expect(list.requests[0]).toMatchObject({ id, hasAttachment: true, read: false, done: false });
    expect(JSON.stringify(list)).not.toContain("token=");
    const detail = await (await admin.GET(get(`/api/admin/${id}`, cookie), context([id]))).json();
    expect(detail.message).toBe("<script>alert(1)</script>");
    const unauth = await admin.POST(post(`${id}/review`, JSON.stringify({ read: true })), context([id, "review"]));
    expect(unauth.status).toBe(401);
    const reviewed = await admin.POST(post(`${id}/review`, JSON.stringify({ read: true, done: true }), cookie), context([id, "review"]));
    expect(await reviewed.json()).toEqual({ read: true, done: true });
    expect((await (await admin.GET(get("/api/admin", cookie), context())).json()).requests[0]).toMatchObject({ read: true, done: true });
    const attachment = await admin.GET(get(`/api/admin/${id}/attachment`, cookie), context([id, "attachment"]));
    expect(await attachment.text()).toBe("pdf");
    expect(attachment.headers.get("cache-control")).toContain("no-store");
    expect(attachment.headers.get("referrer-policy")).toBe("no-referrer");
    expect((await admin.GET(get("/api/admin/..", cookie), context([".."]))).status).toBe(404);
  });

  it("prevents cross-origin posts, expires sessions, invalidates on password change and logout", async () => {
    vi.stubEnv("NODE_ENV", "production");
    expect((await admin.POST(post("login", new URLSearchParams({ password }).toString(), "", "https://evil.test"), context(["login"]))).status).toBe(403);
    const signed = await signIn();
    const cookie = signed.headers.get("set-cookie")!;
    expect(cookie).toContain("; Secure");
    vi.stubEnv("ADMIN_PASSWORD", `${password}changed`);
    expect((await admin.GET(get("/api/admin", cookie), context())).status).toBe(401);
    vi.stubEnv("ADMIN_PASSWORD", password);
    const nextCookie = (await signIn()).headers.get("set-cookie")!;
    const logout = await admin.POST(post("logout", "", nextCookie), context(["logout"]));
    expect(logout.status).toBe(200);
    expect(logout.headers.get("set-cookie")).toContain("Path=/api/admin;");
    expect((await admin.GET(get("/api/admin", nextCookie), context())).status).toBe(401);
    vi.useFakeTimers();
    const expiring = (await signIn()).headers.get("set-cookie")!;
    vi.advanceTimersByTime(8 * 60 * 60 * 1000);
    expect((await admin.GET(get("/api/admin", expiring), context())).status).toBe(401);
  });

  it("does not render untrusted attachment URLs or allow expired downloads", async () => {
    const id = randomUUID();
    const token = randomUUID();
    const dir = path.join(root, "templates", id);
    await mkdir(dir, { recursive: true });
    await mkdir(path.join(root, "requests"));
    const record = { type: "bug", message: "test message", email: "", submittedAt: "2026", downloadUrl: `https://example.test/api/templates/${id}/download?token=${token}` };
    const file = path.join(root, "requests", `${id}.json`);
    await writeFile(file, JSON.stringify(record));
    await writeFile(path.join(dir, "metadata.json"), JSON.stringify({ accessToken: token, expiresAt: "2000-01-01", originalName: "test.pdf", mimeType: "application/pdf" }));
    const cookie = (await signIn()).headers.get("set-cookie")!;
    expect((await admin.GET(get(`/api/admin/${id}/attachment`, cookie), context([id, "attachment"]))).status).toBe(410);
    record.downloadUrl = `https://attacker.test/collect?token=${token}`;
    await writeFile(file, JSON.stringify(record));
    const detail = await (await admin.GET(get(`/api/admin/${id}`, cookie), context([id]))).text();
    expect(detail).not.toContain("attacker.test");
    expect(detail).not.toContain(token);
    expect((await admin.GET(get(`/api/admin/${id}/attachment`, cookie), context([id, "attachment"]))).status).toBe(404);
  });

  it("uses a process-wide lockout regardless of forwarded IP and recovers after 15 minutes", async () => {
    vi.useFakeTimers();
    for (let i = 0; i < 5; i++) {
      const req = post("login", new URLSearchParams({ password: "wrong" }).toString());
      req.headers.set("x-forwarded-for", `192.0.2.${i}`);
      const response = await admin.POST(req, context(["login"]));
      expect(response.status).toBe(i === 4 ? 429 : 401);
      expect(response.headers.get("cache-control")).toContain("no-store");
    }
    expect((await signIn()).status).toBe(429);
    vi.advanceTimersByTime(15 * 60 * 1000);
    expect((await signIn()).status).toBe(200);
  });
});

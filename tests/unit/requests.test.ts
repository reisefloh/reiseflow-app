// @vitest-environment node
import { mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/requests/route";
import { GET } from "@/app/api/templates/[id]/download/route";

let root: string;

beforeEach(async () => {
  root = await mkdtemp(path.join(os.tmpdir(), "reisefloh-requests-"));
  process.env.UPLOAD_DIR = path.join(root, "templates");
  process.env.NEXT_PUBLIC_APP_URL = "https://example.test";
});

afterEach(async () => {
  delete process.env.UPLOAD_DIR;
  delete process.env.NEXT_PUBLIC_APP_URL;
  delete process.env.UPLOAD_MAX_SIZE;
  delete process.env.UPLOAD_RETENTION_DAYS;
  vi.unstubAllEnvs();
  await rm(root, { recursive: true, force: true });
});

function request(file?: File, message = "Bitte unterstützen Sie diese Vorlage.") {
  const form = new FormData();
  form.set("type", "template-request");
  form.set("message", message);
  form.set("email", "test@example.test");
  if (file) form.set("attachment", file);
  return new Request("https://example.test/api/requests", { method: "POST", body: form });
}

describe("user requests", () => {
  it("persists a request without an attachment", async () => {
    const response = await POST(request());
    expect(response.status).toBe(200);
    const files = await readdir(path.join(root, "requests"));
    expect(JSON.parse(await readFile(path.join(root, "requests", files[0]), "utf8"))).toMatchObject({
      type: "template-request", email: "test@example.test",
    });
  });

  it("stores an attachment and enforces token and expiration", async () => {
    const response = await POST(request(new File(["%PDF-1.4"], "Vorlage ä.pdf", { type: "application/pdf" })));
    expect(response.status).toBe(200);
    const { downloadUrl } = await response.json();
    const url = new URL(downloadUrl);
    const id = url.pathname.split("/")[3];
    const context = { params: Promise.resolve({ id }) };
    const metadataPath = path.join(root, "templates", id, "metadata.json");
    const metadata = JSON.parse(await readFile(metadataPath, "utf8"));
    expect(metadata).toMatchObject({ originalName: "Vorlage ä.pdf", userEmail: "test@example.test" });
    expect((await GET(new Request(url.origin + url.pathname), context)).status).toBe(401);
    expect((await GET(new Request(url.origin + url.pathname + "?token=bad"), context)).status).toBe(403);
    const download = await GET(new Request(url), context);
    expect(download.status).toBe(200);
    expect(download.headers.get("cache-control")).toBe("no-store");
    expect(await download.text()).toBe("%PDF-1.4");
    metadata.expiresAt = new Date(Date.now() - 1).toISOString();
    await writeFile(metadataPath, JSON.stringify(metadata));
    expect((await GET(new Request(url), context)).status).toBe(410);
    expect((await GET(new Request(url), { params: Promise.resolve({ id: ".." }) })).status).toBe(404);
  });

  it("rejects invalid text, file types and oversized files", async () => {
    expect((await POST(request(undefined, "kurz"))).status).toBe(400);
    expect((await POST(request(new File(["x"], "test.exe", { type: "application/pdf" })))).status).toBe(400);
    expect((await POST(request(new File(["x"], "test.pdf", { type: "text/html" })))).status).toBe(400);
    expect((await POST(request(new File([new Uint8Array(5 * 1024 * 1024 + 1)], "test.pdf", { type: "application/pdf" })))).status).toBe(400);
    expect((await readdir(root)).length).toBe(0);
  });

  it("rejects cross-site submissions and honors configured size limit", async () => {
    const crossSite = request();
    crossSite.headers.set("sec-fetch-site", "cross-site");
    expect((await POST(crossSite)).status).toBe(403);
    process.env.UPLOAD_MAX_SIZE = "2";
    expect((await POST(request(new File(["abc"], "test.pdf", { type: "application/pdf" })))).status).toBe(400);
  });

  it("does not create localhost download links in production", async () => {
    vi.stubEnv("NODE_ENV", "production");
    delete process.env.NEXT_PUBLIC_APP_URL;
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    expect((await POST(request(new File(["pdf"], "test.pdf", { type: "application/pdf" })))).status).toBe(500);
    expect(log).toHaveBeenCalledWith("[api/requests] Save failed:", "attachment configuration", "UNKNOWN");
    log.mockRestore();
    expect((await readdir(root)).length).toBe(0);
  });

  it("logs storage failures without including request data", async () => {
    await writeFile(path.join(root, "requests"), "not a directory");
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    expect((await POST(request())).status).toBe(500);
    expect(log).toHaveBeenCalledWith("[api/requests] Save failed:", "request storage", "EEXIST");
    log.mockRestore();
  });
});

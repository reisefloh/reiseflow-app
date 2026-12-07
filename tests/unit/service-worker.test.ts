// @vitest-environment node
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { describe, expect, it, vi } from "vitest";

describe("service worker privacy", () => {
  it("uses network only for admin and RSC variants, even with stale cached pages", async () => {
    const listeners: Record<string, (event: never) => void> = {};
    const match = vi.fn(async () => new Response("stale protected page"));
    const put = vi.fn();
    const fetch = vi.fn(async () => { throw new Error("offline"); });
    const caches = { match, open: vi.fn(async () => ({ put })), keys: vi.fn(async () => ["rka-v3", "rka-v4"]), delete: vi.fn() };
    const self = { location: { origin: "https://example.test" }, addEventListener: (name: string, callback: (event: never) => void) => { listeners[name] = callback; }, clients: { claim: vi.fn() } };
    vm.runInNewContext(readFileSync("public/sw.js", "utf8"), { self, caches, fetch, URL, Response });
    for (const pathname of ["/admin", "/admin/", "/admin/123", "/%61dmin/123", "/admin.rsc", "/admin.segments/_tree.segment.rsc", "/api/admin", "/api/admin/123", "/api/admin/123/attachment"]) {
      let response!: Promise<Response>;
      listeners.fetch({ request: { method: "GET", url: `https://example.test${pathname}`, mode: "navigate" }, respondWith: (value: Promise<Response>) => { response = value; } } as never);
      expect((await response).status).toBe(503);
    }
    expect(match).not.toHaveBeenCalled();
    expect(put).not.toHaveBeenCalled();
    let activation!: Promise<void>;
    listeners.activate({ waitUntil: (value: Promise<void>) => { activation = value; } } as never);
    await activation;
    expect(caches.delete).toHaveBeenCalledWith("rka-v3");
  });

  it("keeps all new admin responses network-only even under the installed v3 worker", async () => {
    const listeners: Record<string, (event: never) => void> = {};
    const match = vi.fn(async () => new Response("stale protected page"));
    const put = vi.fn();
    const fetch = vi.fn(async () => new Response("private response", { headers: { "Cache-Control": "no-store" } }));
    const caches = { match, open: vi.fn(async () => ({ put })) };
    const self = { location: { origin: "https://example.test" }, addEventListener: (name: string, callback: (event: never) => void) => { listeners[name] = callback; } };
    vm.runInNewContext(readFileSync("tests/fixtures/sw-v3.js", "utf8"), { self, caches, fetch, URL, Response });
    const dispatch = (pathname: string) => {
      let response!: Promise<Response>;
      listeners.fetch({ request: { method: "GET", url: `https://example.test${pathname}`, mode: "navigate" }, respondWith: (value: Promise<Response>) => { response = value; } } as never);
      return response;
    };
    for (const pathname of ["/api/admin", "/api/admin?x=1", "/api/admin/id", "/api/admin/id/attachment", "/api/admin?_rsc=abc"]) {
      expect(await (await dispatch(pathname)).text()).toBe("private response");
    }
    fetch.mockRejectedValue(new Error("offline"));
    for (const pathname of ["/api/admin", "/api/admin/id", "/api/admin/id/attachment"]) {
      expect((await dispatch(pathname)).status).toBe(503);
    }
    expect(put).not.toHaveBeenCalled();
    expect(match).not.toHaveBeenCalled();
    // A formerly cached legacy page cannot be removed by the new server while v3 is still active.
    expect(await (await dispatch("/admin")).text()).toBe("stale protected page");
  });
});

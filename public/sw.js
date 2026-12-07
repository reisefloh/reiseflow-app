// App-shell cache. Never touches IndexedDB. Bump VERSION to drop old caches.
const VERSION = "v4";
const CACHE = `rka-${VERSION}`;
const ROUTES = ["/", "/zyklus", "/abrechnung", "/einstellungen", "/hilfe"];
const FILES = ["/template/rka.xlsx", "/data/schulen-nrw.json", "/sheet/nrw-logo.jpg", "/sheet/zfsl-logo.png", "/icon-192.png", "/manifest.webmanifest"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      await Promise.allSettled(FILES.map((u) => cache.add(u)));
      for (const route of ROUTES) {
        try {
          const res = await fetch(route);
          if (!res.ok) continue;
          await cache.put(route, res.clone());
          // also keep the scripts and styles the page references
          const assets = new Set((await res.text()).match(/\/_next\/static\/[^"'\\\s)]+\.(?:js|css)/g) ?? []);
          await Promise.allSettled([...assets].map((u) => cache.add(u)));
        } catch {}
      }
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const k of await caches.keys()) if (k.startsWith("rka-") && k !== CACHE) await caches.delete(k);
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("message", (event) => {
  if (event.data === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin || url.pathname.includes("hmr")) return;

  // Protected pages and their Next.js RSC/prefetch variants must never use the cache.
  let pathname;
  try { pathname = decodeURIComponent(url.pathname); } catch { pathname = "/admin"; }
  if (/^\/admin(?:\/|$|\.rsc$|\.segments(?:\/|$))/i.test(pathname) || pathname.startsWith("/api/")) {
    event.respondWith(
      fetch(req).catch(() => new Response(JSON.stringify({ error: "offline" }), { status: 503, headers: { "Content-Type": "application/json" } })),
    );
    return;
  }

  // network first, cache as fallback
  event.respondWith(
    (async () => {
      try {
        const res = await fetch(req);
        if (res.ok && !/\bno-store\b/i.test(res.headers.get("Cache-Control") ?? "")) {
          (await caches.open(CACHE)).put(req, res.clone());
        }
        return res;
      } catch (err) {
        const cached = await caches.match(req);
        if (cached) return cached;
        if (req.mode === "navigate") {
          const shell = (await caches.match(url.pathname)) ?? (await caches.match("/zyklus")) ?? (await caches.match("/"));
          if (shell) return shell;
        }
        throw err;
      }
    })(),
  );
});

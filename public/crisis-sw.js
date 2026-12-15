// Sparar krisplanen (/crisis) i mobilen så att den går att öppna utan täckning (docs/krisplan.md). Gäller bara
// den sidan, och det den behöver för att se ut som vanligt. Kopian tas bort på inloggningssidan och
// startsidan, dit man kommer när man loggar ut (src/components/clear-offline.tsx).
const PAGES = "qms-page-crisis";
const ASSETS = "qms-page-crisis-assets";
const PAGE = "/crisis";
const MAX_ASSETS = 80;

async function save() {
  const res = await fetch(PAGE, { credentials: "same-origin" });
  // En omdirigering betyder att man inte är inloggad: spara inte inloggningssidan.
  if (res.ok && !res.redirected) await (await caches.open(PAGES)).put(PAGE, res);
}

// Stilmallar, typsnitt och skript ändras aldrig under samma adress: de tas ur kopian om de finns där.
async function asset(request) {
  const cache = await caches.open(ASSETS);
  const hit = await cache.match(request);
  if (hit) return hit;
  const res = await fetch(request);
  if (res.ok) {
    await cache.put(request, res.clone());
    const keys = await cache.keys();
    // De äldsta tas bort, så att kopian inte växer för varje ny version av appen.
    for (const old of keys.slice(0, Math.max(0, keys.length - MAX_ASSETS))) await cache.delete(old);
  }
  return res;
}

self.addEventListener("install", (e) => e.waitUntil(save().catch(() => null).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("message", (e) => {
  if (e.data === "save") e.waitUntil(save().catch(() => null));
});

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/_next/static/")) return e.respondWith(asset(e.request));
  if (url.pathname !== PAGE || e.request.headers.has("RSC")) return;
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        if (res.ok && !res.redirected) {
          const copy = res.clone();
          caches.open(PAGES).then((c) => c.put(PAGE, copy));
        }
        return res;
      })
      .catch(() => caches.match(PAGE).then((r) => r || Response.error())),
  );
});

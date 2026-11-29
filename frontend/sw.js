// Kab Tak? service worker: keeps the app working with no internet.
// Strategy: network first (so rules and code are always fresh when online), cache as the fallback.
// Only this site's own files are cached. API calls to the Lambda URL are never cached.

const VERSION = "kt-2026-11-29-6";
const SHELL = [
  "./",
  "index.html",
  "css/app.css",
  "js/app.js",
  "js/engine.js",
  "js/store.js",
  "js/dom.js",
  "js/ics.js",
  "js/pdf.js",
  "js/config.js",
  "js/i18n.js",
  "data/rules.json",
  "data/letters.json",
  "data/guide.json",
  "data/ui-i18n.json",
  "vendor/jspdf.umd.min.js",
  "fonts/ibm-plex-sans-latin-400-normal.woff2",
  "fonts/ibm-plex-sans-latin-500-normal.woff2",
  "fonts/ibm-plex-sans-latin-600-normal.woff2",
  "favicon.svg",
  "manifest.webmanifest",
  "icons/icon-192.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

function withTimeout(promise, ms) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error("timeout")), ms);
    promise.then((r) => { clearTimeout(t); resolve(r); }, (e) => { clearTimeout(t); reject(e); });
  });
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin) return;

  event.respondWith((async () => {
    const cache = await caches.open(VERSION);
    try {
      const res = await withTimeout(fetch(req), 4000);
      if (res.ok) cache.put(req.mode === "navigate" ? "index.html" : req, res.clone());
      return res;
    } catch {
      const hit = await cache.match(req.mode === "navigate" ? "index.html" : req, { ignoreSearch: true });
      if (hit) return hit;
      return new Response("Offline and not cached yet.", { status: 503, headers: { "content-type": "text/plain" } });
    }
  })());
});

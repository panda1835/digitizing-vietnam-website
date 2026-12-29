// Keeps the Du học báo reader's Scans on the reader's device, one cache per
// File; the page decides which Issues to keep (see _data/scanCache.ts).

const PREFIX = "dhb-scans-";
const SCAN = /\/iiif\/2\/du-hoc-bao-(\d+)\//;

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) =>
  event.waitUntil(self.clients.claim())
);

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || request.destination !== "image") return;
  const scan = SCAN.exec(request.url);
  if (!scan) return;
  event.respondWith(keep(event, request.url, PREFIX + scan[1]));
});

async function keep(event, url, name) {
  const cache = await caches.open(name);
  const kept = await cache.match(url);
  if (kept) return kept;
  // An <img> asks without CORS, and the opaque answer it would get cannot be
  // checked for errors and fills the storage quota many times over.
  const response = await fetch(url, { mode: "cors", credentials: "omit" });
  if (response.ok) event.waitUntil(cache.put(url, response.clone()));
  return response;
}

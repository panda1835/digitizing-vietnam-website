// Keeps the Nữ Giới Chung reader's Scans on the reader's device, one cache per
// Issue, plus every Issue's Front Scans; the page decides which Issues to keep
// and fetches the Front Scans (see _data/scanCache.ts).

const PREFIX = "ngc-scans-";
const SCAN = /\/iiif\/2\/nu-gioi-chung-so-(\d+)\//;

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) =>
  event.waitUntil(self.clients.claim())
);

self.addEventListener("fetch", (event) => {
  const { request } = event;
  // Only the sheets' own <img> requests: the page fetches Front Scans itself
  // and keeps them apart, and they must not land in an Issue's cache.
  if (request.method !== "GET" || request.destination !== "image") return;
  const scan = SCAN.exec(request.url);
  if (!scan) return;
  event.respondWith(keep(event, request.url, PREFIX + scan[1]));
});

async function keep(event, url, name) {
  // Also finds the Issue's Front Scans, kept in a cache of their own.
  const kept = await caches.match(url);
  if (kept) return kept;
  const cache = await caches.open(name);
  // An <img> asks without CORS, and the opaque answer it would get cannot be
  // checked for errors and fills the storage quota many times over.
  const response = await fetch(url, { mode: "cors", credentials: "omit" });
  if (response.ok) event.waitUntil(cache.put(url, response.clone()));
  return response;
}

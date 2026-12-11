// The IIIF server sends no caching headers and we cannot change it, so a
// service worker keeps the Scans instead; see docs/adr/0001-cache-scans-in-a-service-worker.md.

import {
  fetchContents,
  fetchScans,
  scanCopies,
  scanPreview,
  type Scan,
} from "./issues";

const WORKER = "/nu-gioi-chung-scans-sw.js";
/** Must match the worker's cache names. */
const PREFIX = "ngc-scans-";
const RECENT = "ngc-scans-recent";
const KEEP = 3;
const FRONT = "ngc-scans-front";
const FRONT_KEPT = "ngc-scans-front-kept";
const FRONT_COUNT = 2;

export function startScanCache() {
  if (!("serviceWorker" in navigator)) return;
  navigator.serviceWorker
    .register(WORKER, { scope: window.location.pathname })
    .catch(() => {});
}

/** Must match the worker's pattern, which names an Issue's cache after its Scans' folder. */
const FOLDER = /\/iiif\/2\/nu-gioi-chung-so-(\d+)\//;

/**
 * Marks an Issue as opened, and drops the Scans of all but the most recently
 * opened Issues. Kept by the Scans' folder, not the Issue's Số: the server's
 * folders do not all match the Issue they hold (see scans.json).
 */
export async function openedIssue(scans: Scan[]) {
  if (!("caches" in window)) return;
  const found = scans.length ? FOLDER.exec(scans[0].service) : null;
  if (!found) return;
  const folder = Number(found[1]);
  let recent: number[] = [];
  try {
    recent = JSON.parse(localStorage.getItem(RECENT) ?? "[]");
  } catch {}
  recent = [folder, ...recent.filter((each) => each !== folder)].slice(0, KEEP);
  try {
    localStorage.setItem(RECENT, JSON.stringify(recent));
  } catch {}
  const kept = new Set([FRONT, ...recent.map((each) => `${PREFIX}${each}`)]);
  try {
    for (const name of await caches.keys())
      if (name.startsWith(PREFIX) && !kept.has(name)) await caches.delete(name);
  } catch {}
}

type Kept = { urls: string[] };

/**
 * Each Scan's preview, and the narrowest sharp copy at least `width` device
 * pixels wide, as the browser would choose it from the sheet's srcset.
 */
function frontCopies(scans: Scan[], width: number): Kept {
  const kept: Kept = { urls: [] };
  for (const scan of scans) {
    const copies = scanCopies(scan);
    const k = copies.findIndex((copy) => copy.width >= width);
    const at = k === -1 ? copies.length - 1 : k;
    kept.urls.push(scanPreview(scan), copies[at].url);
  }
  return kept;
}

function readKept(): Record<number, Kept> {
  try {
    return JSON.parse(localStorage.getItem(FRONT_KEPT) ?? "{}");
  } catch {
    return {};
  }
}

type Wanted = { locale: string; width: number };
let wanted: Wanted | null = null;
let running = false;

/**
 * Keeps every Issue's Front Scans, at the copy a sheet `width` device pixels
 * wide asks for, so that any Issue opens to its first pages at once. A later
 * call replaces an earlier one still running.
 */
export function keepFrontScans(locale: string, width: number) {
  if (!("caches" in window)) return;
  const { connection } = navigator as { connection?: { saveData?: boolean } };
  if (connection?.saveData) return;
  wanted = { locale, width };
  if (!running) void run();
}

export function stopFrontScans() {
  wanted = null;
}

async function run() {
  running = true;
  try {
    while (wanted) {
      const asked = wanted;
      try {
        await keepAt(asked, () => wanted !== asked);
      } catch {}
      if (wanted === asked) wanted = null;
    }
  } finally {
    running = false;
  }
}

// One download at a time, so the reader's own requests always come first.
async function keepAt({ locale, width }: Wanted, stale: () => boolean) {
  const cache = await caches.open(FRONT);
  const kept = readKept();
  for (const { so } of await fetchContents()) {
    if (stale()) return;
    const before = kept[so];
    try {
      // Compared by URL, not only by width: scans.json may move an Issue to another folder.
      const scans = await fetchScans(so, locale);
      const now = frontCopies(scans.slice(0, FRONT_COUNT), width);
      if (before && before.urls.join() === now.urls.join()) continue;
      for (const url of now.urls) {
        if (stale()) return;
        if (await cache.match(url)) continue;
        // A copy the open Issue already holds saves a download.
        const response =
          (await caches.match(url)) ??
          (await fetch(url, { mode: "cors", credentials: "omit" }));
        if (!response.ok) throw new Error(`${url}: ${response.status}`);
        await cache.put(url, response);
      }
      for (const url of before?.urls ?? [])
        if (!now.urls.includes(url)) await cache.delete(url);
      kept[so] = now;
      try {
        localStorage.setItem(FRONT_KEPT, JSON.stringify(kept));
      } catch {}
    } catch {}
  }
}

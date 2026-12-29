// The IIIF server sends no caching headers and we cannot change it, so a
// service worker keeps the Scans instead; see docs/adr/0001-cache-scans-in-a-service-worker.md.

import { scanCopies, scanPreview, type Scan } from "./issues";

const WORKER = "/du-hoc-bao-scans-sw.js";
/** Must match the worker's cache names. */
const PREFIX = "dhb-scans-";
const RECENT = "dhb-scans-recent";
const KEEP = 3;
const FRONT_COUNT = 2;

export function startScanCache() {
  if (!("serviceWorker" in navigator)) return;
  navigator.serviceWorker
    .register(WORKER, { scope: window.location.pathname })
    .catch(() => {});
}

/** Must match the worker's pattern, which names an Issue's cache after its File. */
const FILE = /\/iiif\/2\/du-hoc-bao-(\d+)\//;

const fileOf = (scans: Scan[]) =>
  scans.length ? FILE.exec(scans[0].service)?.[1] ?? null : null;

/** The Files of the most recently opened Issues, the latest first. */
function recentFiles(): string[] {
  try {
    return JSON.parse(localStorage.getItem(RECENT) ?? "[]");
  } catch {
    return [];
  }
}

/**
 * Marks an Issue as opened, and drops the Scans of all but the most recently
 * opened Issues and this one's neighbours.
 */
export async function openedIssue(scans: Scan[], neighbours: Scan[][]) {
  if (!("caches" in window)) return;
  const file = fileOf(scans);
  if (!file) return;
  const recent = [file, ...recentFiles().filter((each) => each !== file)].slice(
    0,
    KEEP
  );
  try {
    localStorage.setItem(RECENT, JSON.stringify(recent));
  } catch {}
  const kept = new Set(
    [...recent, ...neighbours.map(fileOf)].map((each) => `${PREFIX}${each}`)
  );
  try {
    for (const name of await caches.keys())
      if (name.startsWith(PREFIX) && !kept.has(name)) await caches.delete(name);
    for (const each of neighbours) {
      const beside = fileOf(each);
      if (beside && !recent.includes(beside))
        await dropCopies(beside, (url) =>
          each
            .slice(0, FRONT_COUNT)
            .some(({ service }) => url.startsWith(`${service}/`))
        );
    }
  } catch {}
}

async function dropCopies(file: string, keep: (url: string) => boolean) {
  const cache = await caches.open(`${PREFIX}${file}`);
  for (const { url } of await cache.keys()) {
    // Read each time: the reader may have just opened this Issue.
    if (recentFiles().includes(file)) return;
    if (!keep(url)) await cache.delete(url);
  }
}

type Wanted = { neighbours: Scan[][]; copyIndex: number };
let wanted: Wanted | null = null;
let running: Promise<void> | null = null;

/**
 * Fetches the neighbouring Issues' Front Scans in advance, each as its preview
 * and the sharp copy at `copyIndex` in scanCopies. They go into those Issues'
 * own caches, so an Issue has them already when it is opened; other copies there
 * are dropped unless the Issue was opened recently. A later call replaces an
 * earlier one still running.
 */
export function keepNeighbours(
  neighbours: Scan[][],
  copyIndex: number
): Promise<void> {
  if (!("caches" in window)) return Promise.resolve();
  const { connection } = navigator as { connection?: { saveData?: boolean } };
  if (connection?.saveData) return Promise.resolve();
  wanted = { neighbours, copyIndex };
  running ??= run().finally(() => {
    running = null;
  });
  return running;
}

export function stopNeighbours() {
  wanted = null;
}

async function run() {
  while (wanted) {
    const asked: Wanted = wanted;
    const stale = () => wanted !== asked;
    for (const scans of asked.neighbours) {
      if (stale()) break;
      try {
        await keepFront(scans, asked.copyIndex, stale);
      } catch {}
    }
    if (!stale()) wanted = null;
  }
}

// One download at a time, so the reader's own requests always come first.
async function keepFront(
  scans: Scan[],
  copyIndex: number,
  stale: () => boolean
) {
  const file = fileOf(scans);
  if (!file) return;
  const cache = await caches.open(`${PREFIX}${file}`);
  const urls = scans
    .slice(0, FRONT_COUNT)
    .flatMap((scan) => [scanPreview(scan), scanCopies(scan)[copyIndex].url]);
  for (const url of urls) {
    if (stale()) return;
    if (await cache.match(url)) continue;
    try {
      const response = await fetch(url, { mode: "cors", credentials: "omit" });
      if (response.ok) await cache.put(url, response);
    } catch {}
  }
  if (!stale()) await dropCopies(file, (url) => urls.includes(url));
}

// The IIIF server sends no caching headers and we cannot change it, so a
// service worker keeps the Scans instead; see docs/adr/0001-cache-scans-in-a-service-worker.md.

import type { Scan } from "./issues";

const WORKER = "/du-hoc-bao-scans-sw.js";
/** Must match the worker's cache names. */
const PREFIX = "dhb-scans-";
const RECENT = "dhb-scans-recent";
const KEEP = 3;

export function startScanCache() {
  if (!("serviceWorker" in navigator)) return;
  navigator.serviceWorker
    .register(WORKER, { scope: window.location.pathname })
    .catch(() => {});
}

/** Must match the worker's pattern, which names an Issue's cache after its File. */
const FILE = /\/iiif\/2\/du-hoc-bao-(\d+)\//;

/** Marks an Issue as opened, and drops the Scans of all but the most recently opened Issues. */
export async function openedIssue(scans: Scan[]) {
  if (!("caches" in window)) return;
  const file = scans.length ? FILE.exec(scans[0].service)?.[1] : null;
  if (!file) return;
  let recent: string[] = [];
  try {
    recent = JSON.parse(localStorage.getItem(RECENT) ?? "[]");
  } catch {}
  recent = [file, ...recent.filter((each) => each !== file)].slice(0, KEEP);
  try {
    localStorage.setItem(RECENT, JSON.stringify(recent));
  } catch {}
  const kept = new Set(recent.map((each) => `${PREFIX}${each}`));
  try {
    for (const name of await caches.keys())
      if (name.startsWith(PREFIX) && !kept.has(name)) await caches.delete(name);
  } catch {}
}

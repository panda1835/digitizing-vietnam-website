const BASE = "/data/nu-gioi-chung/";

export type Region = {
  page: number;
  /** Left, top, right, bottom, in thousandths of the page. */
  box: [number, number, number, number];
};

export type Item = {
  id: number;
  muc: string;
  title: string;
  authors: string[];
  markdown: string;
  regions: Region[];
};

export type IssueContents = {
  key: string;
  so: number;
  date: string;
  items: Pick<Item, "id" | "muc" | "title">[];
};

export type IssueData = { pages: [number, number][]; items: Item[] };

const requests = new Map<string, Promise<unknown>>();

function fetchCached<T>(url: string): Promise<T> {
  let request = requests.get(url);
  if (!request) {
    request = fetch(url).then((response) => {
      if (!response.ok) throw new Error(`${url}: ${response.status}`);
      return response.json();
    });
    request.catch(() => requests.delete(url));
    requests.set(url, request);
  }
  return request as Promise<T>;
}

export const fetchContents = () =>
  fetchCached<IssueContents[]>(`${BASE}toc.json`);
export const fetchIssue = (key: string) =>
  fetchCached<IssueData>(`${BASE}${key}.json`);

export type DetailField = {
  label: { en: string; vi: string };
  value: { en?: string | null; vi?: string | null };
};

/** Each Issue's fields, by Số. */
export type IssueDetails = Record<string, DetailField[]>;

/**
 * Every Issue's catalogue details: a copy of the backend's, whose own
 * answer takes seconds. Written by snapshot-details.mjs.
 */
export const fetchDetails = () =>
  fetchCached<IssueDetails>(`${BASE}details.json`);

type Manifest = {
  sequences: {
    canvases: {
      width: number;
      images: { resource: { service: { "@id": string } } }[];
    }[];
  }[];
};

/** A Scan on the IIIF image server, which can serve it at any width. */
export type Scan = { service: string; width: number };

export const scanAt = ({ service }: Scan, width: number | "full") =>
  `${service}/full/${width === "full" ? "full" : `${width},`}/0/default.jpg`;

// The sheets and the Front Scans must name a Scan's copies alike, or the
// copies kept in advance are never the ones asked for.

/** The blurry copy a sheet shows until a sharp one arrives. */
export const scanPreview = (scan: Scan) =>
  scanAt(scan, Math.floor(scan.width / 8));

/** The sharp copies a sheet offers the browser, narrowest first. */
export const scanCopies = (scan: Scan) => [
  ...[4, 2].map((share) => {
    const width = Math.floor(scan.width / share);
    return { width, url: scanAt(scan, width) };
  }),
  { width: scan.width, url: scanAt(scan, "full") },
];

/**
 * Each Scan of an Issue, in page order. The backend's IIIF manifest takes
 * about 4 s and cannot be cached, so scans.json holds a copy taken from the
 * manifests; an Issue missing from it still falls back to its manifest.
 *
 * The copy is corrected where the server's folders are off: folder so-19
 * holds Số 20, so-20 holds Số 21, and so-21 and so-22 both hold Số 22. Their
 * manifests point at the wrong folders, so Số 20 to 22 must not fall back.
 */
export async function fetchScans(so: number, locale: string): Promise<Scan[]> {
  const known = await fetchCached<Record<string, Scan[]>>(
    `${BASE}scans.json`
  ).catch(() => null);
  const listed = known?.[so];
  if (listed) return listed;
  const manifest = await fetchCached<Manifest>(
    `${process.env.NEXT_PUBLIC_BACKEND_URL}/get-manifest?item-slug=nu-gioi-chung-so-${so}&locale=${locale}`
  );
  return manifest.sequences[0].canvases.map((canvas) => ({
    service: canvas.images[0].resource.service["@id"],
    width: canvas.width,
  }));
}

export const ADVERTISEMENTS = "Quảng cáo";

/**
 * The Issue's Mục in order of first appearance, each with all its Items.
 * Advertisements come last: they are many, and would push the articles down.
 */
export function groupByMuc(items: IssueContents["items"]) {
  const groups = new Map<string, IssueContents["items"]>();
  for (const item of items) {
    const group = groups.get(item.muc);
    if (group) group.push(item);
    else groups.set(item.muc, [item]);
  }
  const advertisements = groups.get(ADVERTISEMENTS);
  if (advertisements) {
    groups.delete(ADVERTISEMENTS);
    groups.set(ADVERTISEMENTS, advertisements);
  }
  return Array.from(groups);
}

export const queryFor = (so: number, id: number | null) =>
  id === null ? `?so=${so}` : `?so=${so}&id=${id}`;

/** An Issue's date as each locale prints it: "14/6/1918", "14 June 1918". */
export function formatIssueDate(date: string, locale: string) {
  if (locale === "vi") {
    const [year, month, day] = date.split("-").map(Number);
    return `${day}/${month}/${year}`;
  }
  return new Date(date).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

const BASE = "/data/du-hoc-bao/";

export type Region = {
  page: number;
  /** Left, top, right, bottom, in thousandths of the page. */
  box: [number, number, number, number];
};

export type Item = {
  id: string;
  muc: string;
  title: string;
  authors: string[];
  markdown: string;
  regions: Region[];
  /** The Items of the same Issue that give this piece in another language. */
  versions: string[];
};

/** An entry of the Mục lục an Issue prints on its cover, as printed. */
export type PrintedEntry = {
  n: string | null;
  title: string;
  author: string | null;
  pages: string | null;
  section: string | null;
  /** The Item it leads to, if one was found. */
  item: string | null;
};

export type IssueContents = {
  /** "so-29", "so-27-28", or "file-74" where the Số is unknown. */
  key: string;
  so: string | null;
  /** The printed Western date, with only the parts printed: "1927-09-01", "1932-03". */
  date: string | null;
  /** The printed Hán date in Bảo Đại years; its month null if unreadable. */
  han: { year: number; month: number | null } | null;
  items: Pick<Item, "id" | "muc" | "title">[];
  /** Empty where the printed Mục lục can't be read. */
  entries: PrintedEntry[];
};

/** A Duplicate Page, and the page it repeats; or a Stray Page, from another Issue. */
export type PageNote =
  | { page: number; role: "duplicate"; of: number }
  | { page: number; role: "stray"; of: null };

export type IssueData = {
  pages: [number, number][];
  page_notes: PageNote[];
  /** The Printed Pages the Issue's scan lacks, by their printed numbers. */
  missing_pages: number[];
  items: Item[];
};

const UNBOXED = new Set(["Bìa", "Quảng cáo"]);

/** Whether an Item's Regions show as red boxes, rather than only when jumped to. */
export const isBoxed = (item: Item) => !UNBOXED.has(item.muc);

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

/** A Scan on the IIIF image server, which can serve it at any width. */
export type Scan = { service: string; width: number };

export const scanAt = ({ service }: Scan, width: number | "full") =>
  `${service}/full/${width === "full" ? "full" : `${width},`}/0/default.jpg`;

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
 * Each Scan of an Issue, in page order. They are saved in a file because the
 * backend's IIIF manifest takes seconds, can't be cached, and gives one page's
 * width for a whole Issue.
 */
export async function fetchScans(key: string): Promise<Scan[]> {
  const scans = await fetchCached<Record<string, Scan[]>>(`${BASE}scans.json`);
  if (!scans[key]) throw new Error(`${key} has no scans`);
  return scans[key];
}

/** The Issue's Mục in order of first appearance, each with all its Items. */
export function groupByMuc(items: IssueContents["items"]) {
  const groups = new Map<string, IssueContents["items"]>();
  for (const item of items) {
    const group = groups.get(item.muc);
    if (group) group.push(item);
    else groups.set(item.muc, [item]);
  }
  return Array.from(groups);
}

/** Its Item's title, for a printed entry that can't all be read, unless that can't either. */
export function entryHelp(
  { title, item }: Pick<PrintedEntry, "title" | "item">,
  items: IssueContents["items"]
) {
  if (!title.includes("□")) return null;
  const found = items.find(({ id }) => id === item)?.title;
  return found && !found.includes("□") ? found : null;
}

/** Page numbers in order, as ranges where they run on: "25–28, 31". */
export function pageRanges(pages: number[]) {
  const ranges: [number, number][] = [];
  for (const page of pages) {
    const last = ranges[ranges.length - 1];
    if (last && page === last[1] + 1) last[1] = page;
    else ranges.push([page, page]);
  }
  return ranges
    .map(([from, to]) => (from === to ? `${from}` : `${from}–${to}`))
    .join(", ");
}

/** What a link calls an Issue: its Số, or its whole key where that is unknown. */
const linkName = (key: string) => key.replace(/^so-/, "");

/** A place's link: "?so=29&id=p9-1", or "?so=file-74" where the Số is unknown. */
export const queryFor = (key: string, id: string | null) =>
  id === null ? `?so=${linkName(key)}` : `?so=${linkName(key)}&id=${id}`;

/** The place a link names, as written: it may not exist. */
export const placeFrom = (params: { get(name: string): string | null }) => ({
  so: params.get("so"),
  id: params.get("id"),
});

/** The Issue a link's `so` names; the first where it names none. */
export const findIssue = (issues: IssueContents[], so: string | null) =>
  so === null ? issues[0] : issues.find(({ key }) => linkName(key) === so);

/**
 * An Issue's printed date: the Western one, else the Hán one in Bảo Đại years,
 * else null. A Hán date is never turned into a Western one, since the two
 * don't always agree in print.
 */
export function formatIssueDate(
  { date, han }: Pick<IssueContents, "date" | "han">,
  locale: string
) {
  const vi = locale === "vi";
  if (date) {
    if (vi) return date.split("-").map(Number).reverse().join("/");
    const [, month, day] = date.split("-");
    return new Date(date).toLocaleDateString("en-GB", {
      day: day ? "numeric" : undefined,
      month: month ? "long" : undefined,
      year: "numeric",
      timeZone: "UTC",
    });
  }
  if (!han) return null;
  const year = vi ? `năm Bảo Đại thứ ${han.year}` : `Bảo Đại year ${han.year}`;
  if (han.month === null) return year;
  return vi ? `tháng ${han.month} ${year}` : `month ${han.month}, ${year}`;
}

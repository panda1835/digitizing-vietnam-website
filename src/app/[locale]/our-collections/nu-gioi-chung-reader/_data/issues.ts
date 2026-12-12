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

const UNBOXED = new Set(["Quảng cáo", "Lời tựa", "Còn lại"]);

/** Whether an Item's Regions show as red boxes, rather than only when jumped to. */
export const isBoxed = (item: Item) => !UNBOXED.has(item.muc);

const loading = new Map<string, Promise<unknown>>();

function load<T>(url: string): Promise<T> {
  let request = loading.get(url);
  if (!request) {
    request = fetch(url).then((response) => {
      if (!response.ok) throw new Error(`${url}: ${response.status}`);
      return response.json();
    });
    request.catch(() => loading.delete(url));
    loading.set(url, request);
  }
  return request as Promise<T>;
}

export const loadContents = () => load<IssueContents[]>(`${BASE}toc.json`);
export const loadIssue = (key: string) => load<IssueData>(`${BASE}${key}.json`);

type Manifest = {
  sequences: { canvases: { images: { resource: { "@id": string } }[] }[] }[];
};

/** The full-size image of each Scan of an Issue, in page order, from the collection's IIIF manifest. */
export async function loadScans(so: number, locale: string) {
  const manifest = await load<Manifest>(
    `${process.env.NEXT_PUBLIC_BACKEND_URL}/get-manifest?item-slug=nu-gioi-chung-so-${so}&locale=${locale}`
  );
  return manifest.sequences[0].canvases.map(
    (canvas) => canvas.images[0].resource["@id"]
  );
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

export const queryFor = (so: number, id: number | null) =>
  id === null ? `?so=${so}` : `?so=${so}&id=${id}`;

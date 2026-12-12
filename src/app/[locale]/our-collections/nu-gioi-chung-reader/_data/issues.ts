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

export const pdfUrl = (key: string) => `${BASE}${key}.pdf`;
export const PDFJS_URL = `${BASE}pdfjs/pdf.min.mjs`;
export const PDFJS_WORKER_URL = `${BASE}pdfjs/pdf.worker.min.mjs`;

const loading = new Map<string, Promise<unknown>>();

function load<T>(name: string): Promise<T> {
  let request = loading.get(name);
  if (!request) {
    request = fetch(`${BASE}${name}.json`).then((response) => {
      if (!response.ok) throw new Error(`${name}: ${response.status}`);
      return response.json();
    });
    request.catch(() => loading.delete(name));
    loading.set(name, request);
  }
  return request as Promise<T>;
}

export const loadContents = () => load<IssueContents[]>("toc");
export const loadIssue = (key: string) => load<IssueData>(key);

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

"use client";
// PROTOTYPE, throwaway.
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { Merriweather } from "next/font/google";
import { ChevronRight, FileText, Minus, Plus } from "lucide-react";

export const serif = Merriweather({ weight: ["400", "700"], subsets: ["vietnamese"] });
const BASE = "/prototype-nu-gioi-chung/";
export const UNBOXED = new Set(["Quảng cáo", "Lời tựa", "Còn lại"]);
export const FOCUS =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-branding-brown";

/** Height of what stays stuck to the top of the window in variant C: the site's nav bar and the reader's own bar. */
const stuck = () =>
  (parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--ngc-nav")) || 0) + 56;

export type Region = { page: number; box: number[] };
export type Item = { id: string; muc: string; author: string; text: string; title: string; regions: Region[] };
export const placed = (it: Item) => it.regions.length > 0;
export type TocIssue = { key: string; so: number; ready: boolean; items: { id: string; muc: string; title: string }[] };
type IssueData = { pages: number[][]; items: Item[] };

export function useReader() {
  const [toc, setToc] = useState<TocIssue[]>([]);
  const [key, setKey] = useState("So1_Feb1_1918");
  const [data, setData] = useState<IssueData | null>(null);
  const [active, setActive] = useState<number | null>(null);
  const [pane, setPane] = useState<"text" | "pdf">("text");
  const textRef = useRef<HTMLDivElement>(null);
  const pdfRef = useRef<HTMLDivElement>(null);
  const pending = useRef<number | null>(null);

  useEffect(() => {
    fetch(BASE + "toc.json").then((r) => r.json()).then(setToc);
  }, []);
  useEffect(() => {
    let live = true;
    setData(null);
    setActive(null);
    fetch(`${BASE}${key}.json`)
      .then((r) => r.json())
      .then((d) => live && setData(d));
    return () => {
      live = false;
    };
  }, [key]);

  const scrollText = useCallback((i: number) => {
    const el = document.getElementById(`item-${i}`);
    if (!el) return;
    const box = textRef.current;
    // Variant C has no text scroller: the window scrolls the text.
    if (box && getComputedStyle(box).overflowY === "auto")
      box.scrollTo({ top: box.scrollTop + el.getBoundingClientRect().top - box.getBoundingClientRect().top - 12 });
    else window.scrollTo({ top: window.scrollY + el.getBoundingClientRect().top - stuck() - 16 });
  }, []);

  const scrollPdf = useCallback((item: Item | undefined) => {
    const box = pdfRef.current;
    const r = item?.regions[0];
    const page = r?.page;
    const el = page && box?.querySelector<HTMLElement>(`[data-page="${page}"]`);
    if (!box || !el) return;
    const at = el.getBoundingClientRect();
    const b = box.getBoundingClientRect();
    const [x0, y0] = r?.box ?? [0, 0];
    box.scrollTo({
      top: box.scrollTop + at.top - b.top + (y0 / 1000) * at.height - 24,
      left: box.scrollLeft + at.left - b.left + (x0 / 1000) * at.width - 24,
    });
  }, []);

  const go = useCallback(
    (i: number, where: "both" | "text" | "pdf", show?: "text" | "pdf") => {
      if (!data) return;
      setActive(i);
      if (show) setPane(show);
      // Wait for the phone's hidden pane to be laid out.
      setTimeout(() => {
        if (where !== "pdf") scrollText(i);
        if (where !== "text" && placed(data.items[i])) scrollPdf(data.items[i]);
      }, 60);
    },
    [data, scrollPdf, scrollText]
  );

  const open = useCallback(
    (issueKey: string, i?: number) => {
      if (issueKey === key) return i === undefined ? undefined : go(i, "both");
      pending.current = i ?? null;
      setKey(issueKey);
      if (i === undefined) {
        const t = textRef.current;
        t?.scrollTo({ top: 0 });
        if (t && getComputedStyle(t).overflowY !== "auto")
          window.scrollTo({ top: Math.min(window.scrollY, window.scrollY + t.getBoundingClientRect().top - stuck()) });
        pdfRef.current?.scrollTo({ top: 0, left: 0 });
      }
    },
    [go, key]
  );
  useEffect(() => {
    if (data && pending.current !== null) {
      const i = pending.current;
      pending.current = null;
      setTimeout(() => go(i, "both"), 150);
    }
  }, [data, go]);

  const switchPane = (p: "text" | "pdf") => {
    setPane(p);
    if (active !== null) go(active, p);
  };

  const issue = toc.find((t) => t.key === key);
  return { toc, key, issue, data, active, pane, switchPane, textRef, pdfRef, go, open };
}
export type Reader = ReturnType<typeof useReader>;

export function groupByMuc(items: { muc: string; title: string }[]) {
  const m = new Map<string, { i: number; title: string }[]>();
  items.forEach((it, i) => m.set(it.muc, [...(m.get(it.muc) ?? []), { i, title: it.title }]));
  return Array.from(m);
}

export const issueLabel = (t?: TocIssue) => {
  if (!t) return "";
  const m = /_([A-Z][a-z]+?)(\d+)_(\d+)/.exec(t.key);
  const month: Record<string, number> = { Feb: 2, March: 3, April: 4, May: 5, Jun: 6, Jul: 7 };
  return `Số ${t.so}${m ? ` – ${m[2]}/${month[m[1]]}/${m[3]}` : ""}`;
};

/* ---------- text ---------- */
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const inline = (s: string) =>
  esc(s.replace(/\\([$*_|])/g, "\u0001$1"))
    .replace(/\[Hình\]/g, '<span class="hinh">Hình – xem bản chụp</span>')
    .replace(/\[\^(\w+)\]/g, "<sup>$1</sup>")
    .replace(/\*\*\*(.+?)\*\*\*/g, "<strong><em>$1</em></strong>")
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/\*(.+?)\*/g, "<em>$1</em>")
    .replace(/\u0001/g, "");

function render(md: string) {
  const out: string[] = [];
  const notes: string[] = [];
  let p: string[] = [];
  let table: string[] = [];
  const flush = () => {
    if (p.length) out.push(`<p>${p.map(inline).join("<br>")}</p>`);
    if (table.length)
      out.push(
        `<div class="tbl"><table>${table
          .filter((l) => !/^\|[\s:|-]+\|?$/.test(l))
          .map((l) => `<tr>${l.replace(/^\||\|$/g, "").split("|").map((c) => `<td>${inline(c.trim())}</td>`).join("")}</tr>`)
          .join("")}</table></div>`
      );
    p = [];
    table = [];
  };
  for (const l of md.split("\n")) {
    const fn = /^\[\^(\w+)\]:?\s*(.*)/.exec(l);
    if (!l.trim()) flush();
    else if (/^#+ /.test(l)) flush(), out.push(`<h3>${inline(l.replace(/^#+ /, ""))}</h3>`);
    else if (/^\*\*\*$|^---$/.test(l)) flush(), out.push("<hr>");
    else if (fn) flush(), notes.push(`<li><sup>${esc(fn[1])}</sup> ${inline(fn[2])}</li>`);
    else if (l.startsWith("|")) {
      if (p.length) flush();
      table.push(l);
    } else p.push(l);
  }
  flush();
  if (notes.length) out.push(`<ul class="notes">${notes.join("")}</ul>`);
  return out.join("");
}

export function TextContent({ r }: { r: Reader }) {
  if (!r.data) return <p className="p-6 text-gray-600">Đang tải…</p>;
  return (
    <div className={`${serif.className} ngc-text`}>
      <style>{`
        .ngc-text{font-size:1rem;line-height:1.75;color:#181818}
        .ngc-text h3{font-weight:700;font-size:1.2rem;line-height:1.4;margin-block:.9rem .4rem}
        .ngc-text p{margin-block-end:.8rem}
        .ngc-text hr{border-color:#ccc;margin-block:1rem;width:6rem;margin-inline:auto}
        .ngc-text .hinh{display:inline-block;padding:.1rem .6rem;border:1px dashed #8a8a8a;font-size:.8rem;color:#595959}
        .ngc-text .tbl{overflow-x:auto;margin-block-end:.8rem}
        .ngc-text td{padding:.15rem .75rem .15rem 0;vertical-align:top}
        .ngc-text .notes{border-top:1px solid #ccc;padding-block-start:.5rem;font-size:.85rem;color:#444}
      `}</style>
      {r.data.items.map((it, i) => (
        <article
          key={i}
          id={`item-${i}`}
          className={`border-l-4 py-4 pl-4 pr-2 ${
            r.active === i ? "border-l-branding-brown bg-[#faf3e6]" : "border-l-transparent"
          } ${i ? "border-t border-t-black/10" : ""}`}
        >
          <div className="mb-1 flex items-center justify-between gap-3 font-sans text-sm text-[#595959]">
            <span>
              {it.muc}
              {it.author && ` · ${it.author}`}
            </span>
            {placed(it) && (
            <button
              type="button"
              onClick={() => r.go(i, "pdf", "pdf")}
              className={`inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-1 text-[#85590f] hover:underline ${FOCUS}`}
            >
              <FileText className="h-4 w-4" aria-hidden /> Xem bản chụp
            </button>
            )}
          </div>
          <div dangerouslySetInnerHTML={{ __html: render(it.text) }} />
        </article>
      ))}
    </div>
  );
}

/* ---------- PDF ---------- */
let pdfjs: Promise<any> | null = null;
const loadPdfjs = () =>
  (pdfjs ??= import(/* webpackIgnore: true */ (BASE + "pdf.min.mjs") as any).then((m: any) => {
    m.GlobalWorkerOptions.workerSrc = BASE + "pdf.worker.min.mjs";
    return m;
  }));

function PdfPage({ doc, n, size, r, width }: { doc: any; n: number; size: number[]; r: Reader; width: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setNear(e.isIntersecting), { rootMargin: "1000px" });
    io.observe(ref.current!);
    return () => io.disconnect();
  }, []);
  useEffect(() => {
    if (!near || !doc || !width) return;
    let task: any;
    let dead = false;
    const wait = setTimeout(() => doc.getPage(n).then((page: any) => {
      if (dead || !canvas.current) return;
      const scale = (width / size[0]) * Math.min(window.devicePixelRatio || 1, 2);
      const viewport = page.getViewport({ scale });
      const off = document.createElement("canvas");
      off.width = viewport.width;
      off.height = viewport.height;
      task = page.render({ canvasContext: off.getContext("2d")!, viewport });
      task.promise
        .then(() => {
          const c = canvas.current;
          if (dead || !c) return;
          c.width = off.width;
          c.height = off.height;
          c.getContext("2d")!.drawImage(off, 0, 0);
        })
        .catch(() => {});
    }), 120);
    return () => {
      dead = true;
      clearTimeout(wait);
      task?.cancel();
    };
  }, [near, doc, n, width, size]);
  return (
    <div
      ref={ref}
      data-page={n}
      className="relative mx-auto mb-3 bg-white shadow"
      style={{ width, aspectRatio: `${size[0]} / ${size[1]}` }}
    >
      <canvas ref={canvas} className="absolute inset-0 h-full w-full" />
      {r.data?.items.map((it, i) =>
        it.regions.map((g, k) => {
          if (g.page !== n) return null;
          const on = r.active === i;
          const place = {
            left: `${g.box[0] / 10}%`,
            top: `${g.box[1] / 10}%`,
            width: `${(g.box[2] - g.box[0]) / 10}%`,
            height: `${(g.box[3] - g.box[1]) / 10}%`,
          };
          if (UNBOXED.has(it.muc))
            // No red box for these; outlined only while one is the Item just jumped to.
            return on ? (
              <div key={`${i}-${k}`} style={place} className="pointer-events-none absolute border-2 border-dashed border-[#6d6d6d]" />
            ) : null;
          return (
            <button
              key={`${i}-${k}`}
              type="button"
              aria-label={`Đọc: ${it.title}`}
              title={it.title}
              onClick={() => r.go(i, "text", "text")}
              style={place}
              className={`absolute cursor-pointer border-2 border-[#c8102e] transition-colors hover:bg-[#c8102e]/10 ${
                on ? "bg-[#c8102e]/15" : ""
              } ${FOCUS}`}
            />
          );
        })
      )}
    </div>
  );
}

/** Fills its parent, which must have a height. */
export function PdfPane({ r }: { r: Reader }) {
  const [doc, setDoc] = useState<any>(null);
  const [zoom, setZoom] = useState(1);
  const [base, setBase] = useState(0);
  const [page, setPage] = useState(1);
  const box = r.pdfRef;
  useEffect(() => {
    let task: any;
    let dead = false;
    setDoc(null);
    setPage(1);
    loadPdfjs().then((m) => {
      if (dead) return;
      task = m.getDocument(`${BASE}${r.key}.pdf`);
      task.promise.then((d: any) => !dead && setDoc(d)).catch(() => {});
    });
    return () => {
      dead = true;
      task?.destroy();
    };
  }, [r.key]);
  const ratio = useRef(0);
  useLayoutEffect(() => {
    const el = box.current!;
    el.scrollTop = ratio.current * el.scrollHeight;
  }, [base, box]);
  useEffect(() => {
    const ro = new ResizeObserver(([e]) => {
      if (!e.contentRect.width) return;
      ratio.current = box.current!.scrollTop / box.current!.scrollHeight;
      setBase(Math.floor(e.contentRect.width));
    });
    ro.observe(box.current!);
    return () => ro.disconnect();
  }, [box]);
  const rezoom = (z: number) => {
    const el = box.current!;
    const at = el.scrollTop / el.scrollHeight;
    setZoom(z);
    requestAnimationFrame(() => requestAnimationFrame(() => (el.scrollTop = at * el.scrollHeight)));
  };
  const onScroll = () => {
    const el = box.current!;
    const mid = el.getBoundingClientRect().top + el.clientHeight / 2;
    let n = 1;
    el.querySelectorAll<HTMLElement>("[data-page]").forEach((p) => {
      if (p.getBoundingClientRect().top <= mid) n = Number(p.dataset.page);
    });
    setPage(n);
  };
  const btn = `flex h-9 w-9 items-center justify-center rounded hover:bg-white/20 disabled:opacity-40 ${FOCUS}`;
  return (
    <div className="relative h-full min-h-0 bg-[#e4e2dd]">
      <div ref={box} onScroll={onScroll} className="h-full overflow-auto p-3" style={{ scrollbarGutter: "stable" }}>
        {base > 0 &&
          r.data?.pages.map((size, k) => (
            <PdfPage key={`${r.key}-${k}`} doc={doc} n={k + 1} size={size} r={r} width={Math.floor(base * zoom)} />
          ))}
      </div>
      <div className="absolute bottom-3 right-3 flex items-center gap-1 rounded-lg bg-black/80 px-1 text-sm text-white">
        <button type="button" className={btn} aria-label="Thu nhỏ" disabled={zoom <= 1} onClick={() => rezoom(zoom - 0.5)}>
          <Minus className="h-4 w-4" aria-hidden />
        </button>
        <span className="tabular-nums">{Math.round(zoom * 100)}%</span>
        <button type="button" className={btn} aria-label="Phóng to" disabled={zoom >= 3} onClick={() => rezoom(zoom + 0.5)}>
          <Plus className="h-4 w-4" aria-hidden />
        </button>
        <span className="px-2 tabular-nums">
          Trang {page}/{r.data?.pages.length ?? "–"}
        </span>
      </div>
    </div>
  );
}

/* ---------- bits the variants place differently ---------- */
export function PaneSwitch({ r, className = "" }: { r: Reader; className?: string }) {
  return (
    <div className={`flex rounded-lg border border-black/20 bg-white p-0.5 text-sm ${className}`}>
      {(["text", "pdf"] as const).map((p) => (
        <button
          key={p}
          type="button"
          aria-pressed={r.pane === p}
          onClick={() => r.switchPane(p)}
          className={`min-h-9 flex-1 whitespace-nowrap rounded-md px-4 py-1.5 ${
            r.pane === p ? "bg-[#85590f] font-semibold text-white" : "text-branding-black"
          } ${FOCUS}`}
        >
          {p === "text" ? "Văn bản" : "Bản chụp"}
        </button>
      ))}
    </div>
  );
}

/** Accordion contents (variants A and B): Issue → Mục → titles. */
export function TocTree({ r, onPick }: { r: Reader; onPick?: () => void }) {
  const [openIssue, setOpenIssue] = useState<string | null>(r.key);
  const [openMuc, setOpenMuc] = useState<string | null>(null);
  const row = `flex w-full items-center gap-2 rounded px-2 py-2 text-left hover:bg-black/5 disabled:opacity-45 ${FOCUS}`;
  return (
    <ul className="text-[0.95rem]">
      {r.toc.map((t) => (
        <li key={t.key}>
          <button
            type="button"
            disabled={!t.ready}
            title={t.ready ? undefined : "Chưa có trong bản thử"}
            aria-expanded={openIssue === t.key}
            onClick={() => {
              setOpenIssue(openIssue === t.key ? null : t.key);
              setOpenMuc(null);
              r.open(t.key);
            }}
            className={`${row} font-semibold ${t.key === r.key ? "text-[#85590f]" : ""}`}
          >
            <ChevronRight className={`h-4 w-4 shrink-0 transition-transform ${openIssue === t.key ? "rotate-90" : ""}`} aria-hidden />
            {issueLabel(t)}
          </button>
          {openIssue === t.key && (
            <ul className="ml-4 border-l border-black/15 pl-2">
              {groupByMuc(t.items).map(([muc, its]) => (
                <li key={muc}>
                  <button
                    type="button"
                    aria-expanded={openMuc === muc}
                    onClick={() => setOpenMuc(openMuc === muc ? null : muc)}
                    className={row}
                  >
                    <ChevronRight className={`h-4 w-4 shrink-0 transition-transform ${openMuc === muc ? "rotate-90" : ""}`} aria-hidden />
                    <span className="flex-1">{muc}</span>
                    <span className="text-sm text-[#595959]">{its.length}</span>
                  </button>
                  {openMuc === muc && (
                    <ul className="ml-4 border-l border-black/15 pl-2">
                      {its.map(({ i, title }) => (
                        <li key={i}>
                          <button
                            type="button"
                            onClick={() => {
                              r.open(t.key, i);
                              onPick?.();
                            }}
                            className={`${row} text-sm ${t.key === r.key && r.active === i ? "bg-[#f4e7cf] font-semibold" : ""}`}
                          >
                            {title}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ul>
          )}
        </li>
      ))}
    </ul>
  );
}

/** Contents as three columns side by side (variant C). */
export function TocColumns({ r, onPick }: { r: Reader; onPick: () => void }) {
  const groups = groupByMuc(r.issue?.items ?? []);
  const [muc, setMuc] = useState<string | null>(null);
  const cur = groups.find(([m]) => m === muc) ?? groups[0];
  const cell = `w-full rounded px-3 py-2 text-left hover:bg-black/5 disabled:opacity-45 ${FOCUS}`;
  const on = "bg-[#f4e7cf] font-semibold";
  const col = "min-h-0 min-w-0 overflow-y-auto overflow-x-hidden p-2";
  return (
    <div className="grid h-full grid-cols-[6.5rem_1fr] grid-rows-[minmax(0,2fr)_minmax(0,3fr)] md:grid-cols-[12rem_14rem_1fr] md:grid-rows-1">
      <ul className={`${col} row-span-2 border-r border-black/10 md:row-span-1`}>
        {r.toc.map((t) => (
          <li key={t.key}>
            <button type="button" disabled={!t.ready} onClick={() => (r.open(t.key), setMuc(null))} className={`${cell} ${t.key === r.key ? on : ""}`}>
              <span className="md:hidden">Số {t.so}</span>
              <span className="hidden md:inline">{issueLabel(t)}</span>
            </button>
          </li>
        ))}
      </ul>
      <ul className={`${col} border-b border-black/10 md:border-b-0 md:border-r`}>
        {groups.map(([m, its]) => (
          <li key={m}>
            <button type="button" onClick={() => setMuc(m)} className={`${cell} flex justify-between gap-2 ${cur?.[0] === m ? on : ""}`}>
              {m} <span className="text-sm font-normal text-[#595959]">{its.length}</span>
            </button>
          </li>
        ))}
      </ul>
      <ul className={`${col} content-start md:grid md:grid-cols-2 md:gap-x-2`}>
        {cur?.[1].map(({ i, title }) => (
          <li key={i} className="min-w-0 break-words">
            <button type="button" onClick={() => (r.open(r.key, i), onPick())} className={`${cell} text-sm ${r.active === i ? on : ""}`}>
              {title}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

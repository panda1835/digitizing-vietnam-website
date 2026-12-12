"use client";

import {
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from "react";
import { Minus, Plus } from "lucide-react";

import {
  isBoxed,
  pdfUrl,
  PDFJS_URL,
  PDFJS_WORKER_URL,
  type Item,
  type Region,
} from "../_data/issues";
import type { Labels } from "../_data/labels";
import styles from "../reader.module.css";

type RenderTask = { promise: Promise<void>; cancel: () => void };
type PdfPageProxy = {
  getViewport: (o: { scale: number }) => { width: number; height: number };
  render: (o: {
    canvasContext: CanvasRenderingContext2D;
    viewport: { width: number; height: number };
  }) => RenderTask;
};
type PdfDocument = { getPage: (n: number) => Promise<PdfPageProxy> };
type Pdfjs = {
  GlobalWorkerOptions: { workerSrc: string };
  getDocument: (url: string) => {
    promise: Promise<PdfDocument>;
    destroy: () => Promise<void>;
  };
};

// pdf.js is served from public/ and imported by the browser itself, so it adds
// no package and webpack never has to parse it.
let pdfjs: Promise<Pdfjs> | null = null;
function loadPdfjs(): Promise<Pdfjs> {
  if (!pdfjs) {
    pdfjs = import(/* webpackIgnore: true */ PDFJS_URL).then((lib: Pdfjs) => {
      lib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER_URL;
      return lib;
    });
    pdfjs.catch(() => (pdfjs = null));
  }
  return pdfjs;
}

// iOS refuses canvases above about 16.7 million pixels.
const MAX_CANVAS_PIXELS = 16_000_000;

type PageBox = { item: Item; region: Region };

const PdfPage = memo(function PdfPage({
  doc,
  n,
  size,
  boxes,
  activeId,
  zoom,
  scroller,
  labels,
  onRead,
}: {
  doc: PdfDocument | null;
  n: number;
  size: [number, number];
  boxes: PageBox[];
  activeId: number | null;
  zoom: number;
  scroller: RefObject<HTMLDivElement>;
  labels: Labels;
  onRead: (id: number) => void;
}) {
  const page = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [near, setNear] = useState(false);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const seen = new IntersectionObserver(
      (entries) => setNear(entries[entries.length - 1].isIntersecting),
      { root: scroller.current, rootMargin: "1000px" }
    );
    let wait: ReturnType<typeof setTimeout>;
    const sized = new ResizeObserver(([entry]) => {
      clearTimeout(wait);
      wait = setTimeout(() => setWidth(entry.contentRect.width), 120);
    });
    seen.observe(page.current!);
    sized.observe(page.current!);
    return () => {
      clearTimeout(wait);
      seen.disconnect();
      sized.disconnect();
    };
  }, [scroller]);

  useEffect(() => {
    const target = canvas.current!;
    if (!near) {
      target.width = target.height = 0;
      return;
    }
    if (!doc || !width) return;
    let task: RenderTask | undefined;
    let dead = false;
    (async () => {
      const proxy = await doc.getPage(n);
      if (dead) return;
      const scale = Math.min(
        (width / size[0]) * Math.min(window.devicePixelRatio || 1, 2),
        Math.sqrt(MAX_CANVAS_PIXELS / (size[0] * size[1]))
      );
      const viewport = proxy.getViewport({ scale });
      // Drawn off screen first, so a resize never blanks the page.
      const drawn = document.createElement("canvas");
      drawn.width = viewport.width;
      drawn.height = viewport.height;
      task = proxy.render({
        canvasContext: drawn.getContext("2d")!,
        viewport,
      });
      await task.promise;
      if (dead) return;
      target.width = drawn.width;
      target.height = drawn.height;
      target.getContext("2d")!.drawImage(drawn, 0, 0);
    })().catch(() => {
      // A cancelled render rejects; the page is drawn again when next needed.
    });
    return () => {
      dead = true;
      task?.cancel();
    };
  }, [doc, n, near, size, width]);

  return (
    <div
      ref={page}
      data-page={n}
      className={styles.pdfPage}
      style={{
        width: `${zoom * 100}%`,
        aspectRatio: `${size[0]} / ${size[1]}`,
      }}
    >
      <canvas ref={canvas} aria-hidden />
      {boxes.map(({ item, region }, k) => {
        const [left, top, right, bottom] = region.box;
        const active = item.id === activeId;
        const place = {
          left: `${left / 10}%`,
          top: `${top / 10}%`,
          width: `${(right - left) / 10}%`,
          height: `${(bottom - top) / 10}%`,
        };
        if (!isBoxed(item))
          return active ? (
            <div key={k} className={styles.outline} style={place} />
          ) : null;
        return (
          <button
            key={k}
            type="button"
            className={styles.box}
            style={place}
            data-active={active || undefined}
            aria-label={labels.read(item.title)}
            title={item.title}
            onClick={() => onRead(item.id)}
          />
        );
      })}
    </div>
  );
});

const area = ({ region: { box } }: PageBox) =>
  (box[2] - box[0]) * (box[3] - box[1]);

/** Where the PDF should go; a new object each time, so that the same place can be asked for twice. */
export type PdfJump = { region: Region | null };

export default function PdfPane({
  issueKey,
  pages,
  items,
  activeId,
  jump,
  labels,
  onRead,
}: {
  issueKey: string;
  pages: [number, number][];
  items: Item[];
  activeId: number | null;
  jump: PdfJump | null;
  labels: Labels;
  onRead: (id: number) => void;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const [doc, setDoc] = useState<PdfDocument | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [visible, setVisible] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [page, setPage] = useState(1);

  // The middle of the view, as a share of the whole, so that resizing keeps the place.
  const middle = useRef({ x: 0.5, y: 0 });
  const pending = useRef<PdfJump | null>(null);

  const remember = useCallback(() => {
    const el = scroller.current!;
    if (!el.clientHeight) return;
    middle.current = {
      x: (el.scrollLeft + el.clientWidth / 2) / el.scrollWidth,
      y: (el.scrollTop + el.clientHeight / 2) / el.scrollHeight,
    };
  }, []);

  const settle = useCallback(() => {
    const el = scroller.current!;
    if (!el.clientHeight) return;
    const target = pending.current;
    pending.current = null;
    if (!target) {
      el.scrollTop = middle.current.y * el.scrollHeight - el.clientHeight / 2;
      el.scrollLeft = middle.current.x * el.scrollWidth - el.clientWidth / 2;
      return;
    }
    const sheet =
      target.region &&
      el.querySelector<HTMLElement>(`[data-page="${target.region.page}"]`);
    if (!target.region || !sheet) el.scrollTo({ top: 0, left: 0 });
    else {
      const [left, top] = target.region.box;
      const from = el.getBoundingClientRect();
      const to = sheet.getBoundingClientRect();
      el.scrollTop += to.top - from.top + (top / 1000) * to.height - 24;
      el.scrollLeft += to.left - from.left + (left / 1000) * to.width - 24;
    }
    remember();
  }, [remember]);

  useLayoutEffect(() => {
    if (!jump) return;
    pending.current = jump;
    settle();
  }, [jump, settle]);

  useLayoutEffect(settle, [zoom, settle]);

  useEffect(() => {
    const sized = new ResizeObserver(() => {
      setVisible(scroller.current!.clientHeight > 0);
      settle();
    });
    sized.observe(scroller.current!);
    return () => sized.disconnect();
  }, [settle]);

  // A phone shows one pane at a time: a PDF nobody has opened is not downloaded.
  const [wanted, setWanted] = useState<string | null>(null);
  useEffect(() => {
    if (visible) setWanted(issueKey);
  }, [visible, issueKey]);

  useEffect(() => {
    if (wanted !== issueKey) return;
    let dead = false;
    let task: ReturnType<Pdfjs["getDocument"]> | undefined;
    setFailed(false);
    loadPdfjs()
      .then((lib) => {
        if (dead) return;
        task = lib.getDocument(pdfUrl(issueKey));
        return task.promise.then((loaded) => {
          if (!dead) setDoc(loaded);
        });
      })
      .catch(() => {
        if (!dead) setFailed(true);
      });
    return () => {
      dead = true;
      setDoc(null);
      task?.destroy().catch(() => {});
    };
  }, [wanted, issueKey, attempt]);

  const boxesByPage = useMemo(
    () =>
      pages.map((_, k) =>
        items
          .flatMap((item) => item.regions.map((region) => ({ item, region })))
          .filter(({ region }) => region.page === k + 1)
          // Later boxes lie on top: where two overlap, the smaller gets the click.
          .sort((a, b) => area(b) - area(a))
      ),
    [pages, items]
  );

  const onScroll = () => {
    remember();
    const el = scroller.current!;
    const line = el.getBoundingClientRect().top + el.clientHeight / 2;
    let seen = 1;
    el.querySelectorAll<HTMLElement>("[data-page]").forEach((sheet) => {
      if (sheet.getBoundingClientRect().top <= line)
        seen = Number(sheet.dataset.page);
    });
    setPage(seen);
  };

  return (
    <div className={styles.pdf}>
      <div ref={scroller} className={styles.pdfScroller} onScroll={onScroll}>
        {pages.map((size, k) => (
          <PdfPage
            key={`${issueKey}-${k}`}
            doc={doc}
            n={k + 1}
            size={size}
            boxes={boxesByPage[k]}
            activeId={activeId}
            zoom={zoom}
            scroller={scroller}
            labels={labels}
            onRead={onRead}
          />
        ))}
      </div>
      {!doc && (
        <div className={styles.pdfStatus} role="status">
          {failed ? (
            <>
              {labels.loadFailed}{" "}
              <button type="button" onClick={() => setAttempt(attempt + 1)}>
                {labels.retry}
              </button>
            </>
          ) : (
            labels.loading
          )}
        </div>
      )}
      <div className={styles.pdfControls}>
        <button
          type="button"
          aria-label={labels.zoomOut}
          disabled={zoom <= 1}
          onClick={() => setZoom(zoom - 0.5)}
        >
          <Minus className="h-4 w-4" aria-hidden />
        </button>
        <span>{Math.round(zoom * 100)}%</span>
        <button
          type="button"
          aria-label={labels.zoomIn}
          disabled={zoom >= 3}
          onClick={() => setZoom(zoom + 0.5)}
        >
          <Plus className="h-4 w-4" aria-hidden />
        </button>
        <span className="px-2">{labels.page(page, pages.length || "–")}</span>
      </div>
    </div>
  );
}

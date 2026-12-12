"use client";

import {
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Minus, Plus } from "lucide-react";

import { isBoxed, loadScans, type Item, type Region } from "../_data/issues";
import type { Labels } from "../_data/labels";
import styles from "../reader.module.css";

type PageBox = { item: Item; region: Region };

const Sheet = memo(function Sheet({
  n,
  size,
  src,
  inView,
  boxes,
  activeId,
  zoom,
  labels,
  onRead,
}: {
  n: number;
  size: [number, number];
  src: string | undefined;
  inView: boolean;
  boxes: PageBox[];
  activeId: number | null;
  zoom: number;
  labels: Labels;
  onRead: (id: number) => void;
}) {
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  return (
    <div
      data-page={n}
      className={styles.sheet}
      style={{
        width: `${zoom * 100}%`,
        aspectRatio: `${size[0]} / ${size[1]}`,
      }}
    >
      {src && !failed && (
        // eslint-disable-next-line @next/next/no-img-element -- the IIIF server already serves the size we want, and the optimizer would fetch each Scan again.
        <img
          key={attempt}
          src={src}
          alt=""
          decoding="async"
          fetchPriority={inView ? "high" : "auto"}
          onError={() => setFailed(true)}
        />
      )}
      {failed && (
        <div className={styles.sheetStatus} role="status">
          {labels.loadFailed}{" "}
          <button
            type="button"
            onClick={() => {
              setFailed(false);
              setAttempt(attempt + 1);
            }}
          >
            {labels.retry}
          </button>
        </div>
      )}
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

/** Where the Scans should go; a new object each time, so that the same place can be asked for twice. */
export type ScanJump = { region: Region | null };

export default function ScanPane({
  so,
  locale,
  pages,
  items,
  activeId,
  jump,
  labels,
  onRead,
}: {
  so: number;
  locale: string;
  pages: [number, number][];
  items: Item[];
  activeId: number | null;
  jump: ScanJump | null;
  labels: Labels;
  onRead: (id: number) => void;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const [scans, setScans] = useState<string[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [visible, setVisible] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [page, setPage] = useState(1);

  // The middle of the view, as a share of the whole, so that resizing keeps the place.
  const middle = useRef({ x: 0.5, y: 0 });
  const pending = useRef<ScanJump | null>(null);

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

  // A phone shows one pane at a time: Scans nobody has opened are not downloaded.
  const [wanted, setWanted] = useState<number | null>(null);
  useEffect(() => {
    if (visible) setWanted(so);
  }, [visible, so]);

  useEffect(() => {
    if (wanted !== so) return;
    let dead = false;
    setFailed(false);
    loadScans(so, locale)
      .then((list) => {
        if (!dead) setScans(list);
      })
      .catch(() => {
        if (!dead) setFailed(true);
      });
    return () => {
      dead = true;
      setScans(null);
    };
  }, [wanted, so, locale, attempt]);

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
    <div className={styles.viewer}>
      <div ref={scroller} className={styles.viewerScroller} onScroll={onScroll}>
        {pages.map((size, k) => (
          <Sheet
            key={`${locale}-${so}-${k}`}
            n={k + 1}
            size={size}
            src={scans?.[k]}
            // Every page starts loading at once; the one in view goes first.
            inView={page === k + 1}
            boxes={boxesByPage[k]}
            activeId={activeId}
            zoom={zoom}
            labels={labels}
            onRead={onRead}
          />
        ))}
      </div>
      {!scans && (
        <div className={styles.viewerStatus} role="status">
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
      <div className={styles.viewerControls}>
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

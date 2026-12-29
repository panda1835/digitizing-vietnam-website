"use client";

import {
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useId,
  useRef,
  useState,
  type PointerEvent,
} from "react";
import { useTranslations } from "next-intl";
import { LayoutGrid, Minus, Plus, X } from "lucide-react";

import { cn } from "@/lib/utils";
import {
  fetchScans,
  isBoxed,
  scanAt,
  scanCopies,
  scanPreview,
  type Item,
  type PageNote,
  type Region,
  type Scan,
} from "../_data/issues";
import { nearPages, type NearPages } from "../_data/nearPages";
import {
  keepNeighbours,
  openedIssue,
  startScanCache,
  stopNeighbours,
} from "../_data/scanCache";

type PageBox = { item: Item; region: Region };
type OpenScans = { list: Scan[]; neighbours: Scan[][] };

/** Few, so that a page the reader jumps to never waits behind a whole Issue's. */
const PREVIEWS_AT_ONCE = 6;
/** In ms. Pages the reader only scrolls past are not worth a sharp copy. */
const SCROLL_REST = 150;

const retryClass = "text-[#85590f] underline";
const litBoxClass =
  "bg-[rgb(133_89_15/0.12)] shadow-[inset_0_0_0_2px_rgb(133_89_15/0.65)]";
const controlClass =
  "grid size-9 place-items-center rounded hover:bg-[#f4e7cf] hover:text-[#85590f] focus-visible:![outline-offset:-2px] disabled:opacity-40 aria-pressed:bg-[#f4e7cf] aria-pressed:text-[#85590f]";

const srcSetFor = (scan: Scan) =>
  scanCopies(scan)
    .map(({ url, width }) => `${url} ${width}w`)
    .join(", ");

const Sheet = memo(function Sheet({
  n,
  size,
  note,
  scan,
  width,
  previewed,
  sharp,
  inView,
  boxes,
  holes,
  dimmed,
  focusId,
  hotId,
  zoom,
  onPick,
  onHot,
  onPreviewSettled,
  onSharpSettled,
}: {
  n: number;
  size: [number, number];
  note: PageNote | undefined;
  scan: Scan | undefined;
  /** The sheet's width on screen, in CSS pixels; 0 until measured. */
  width: number;
  /** Whether the preview may load; once it has begun it stays. */
  previewed: boolean;
  /** Whether the sharp copy may load; one that has arrived stays. */
  sharp: boolean;
  inView: boolean;
  boxes: PageBox[];
  /** The focused Item's Regions on this page, left bright by the dimming. */
  holes: Region["box"][];
  dimmed: boolean;
  focusId: string | null;
  hotId: string | null;
  zoom: number;
  onPick: (id: string) => void;
  onHot: (id: string | null) => void;
  /** Both are called when the copy has arrived or failed. */
  onPreviewSettled: (n: number) => void;
  /** `url` is the copy the browser chose, or null if it failed. */
  onSharpSettled: (n: number, url: string | null) => void;
}) {
  const t = useTranslations("DuHocBaoReader");
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [preview, setPreview] = useState(previewed);
  if (scan && previewed && !preview) setPreview(true);
  const [arrived, setArrived] = useState(false);
  // Held while the sheet is far away, or a new width would load every page read so far again.
  const [sharpWidth, setSharpWidth] = useState(0);
  if (sharp && width > 0 && sharpWidth !== width) setSharpWidth(width);
  const mask = `dhb-mask-${useId()}`;

  const sheet = (
    <div
      data-page={n}
      className="relative mb-3 bg-white shadow-[0_1px_3px_rgb(0_0_0/0.2)] [&>img]:absolute [&>img]:inset-0 [&>img]:size-full"
      style={{
        width: `${zoom * 100}%`,
        aspectRatio: `${size[0]} / ${size[1]}`,
      }}
    >
      {/* eslint-disable @next/next/no-img-element -- the IIIF server already serves the sizes we want, and the optimizer would fetch each Scan again. */}
      {scan && preview && (
        <img
          src={scanPreview(scan)}
          alt=""
          decoding="async"
          onLoad={() => onPreviewSettled(n)}
          onError={() => onPreviewSettled(n)}
        />
      )}
      {scan && sharpWidth > 0 && (sharp || arrived) && !failed && (
        // The preview stays underneath until this copy arrives.
        <img
          key={attempt}
          src={scanAt(scan, "full")}
          srcSet={srcSetFor(scan)}
          sizes={`${sharpWidth}px`}
          alt=""
          decoding="async"
          fetchPriority={inView ? "high" : "auto"}
          onLoad={(event) => {
            setArrived(true);
            onSharpSettled(n, event.currentTarget.currentSrc);
          }}
          onError={() => {
            setFailed(true);
            onSharpSettled(n, null);
          }}
        />
      )}
      {/* eslint-enable @next/next/no-img-element */}
      <svg
        className={cn(
          "pointer-events-none absolute inset-0 size-full opacity-0 transition-opacity duration-200 ease-out motion-reduce:transition-none",
          dimmed && "opacity-[calc(0.55*var(--dim-share,1))]"
        )}
        viewBox="0 0 1000 1000"
        preserveAspectRatio="none"
        aria-hidden
      >
        <mask id={mask}>
          <rect width="1000" height="1000" fill="#fff" />
          {holes.map(([left, top, right, bottom], k) => (
            <rect
              key={k}
              x={left}
              y={top}
              width={right - left}
              height={bottom - top}
              fill="#000"
            />
          ))}
        </mask>
        <rect width="1000" height="1000" mask={`url(#${mask})`} />
      </svg>
      {failed && (
        <div
          className="absolute inset-x-0 top-1/2 mx-auto w-fit -translate-y-1/2 text-sm"
          role="status"
        >
          {t("loadFailed")}{" "}
          <button
            type="button"
            className={retryClass}
            onClick={() => {
              setFailed(false);
              setAttempt(attempt + 1);
            }}
          >
            {t("retry")}
          </button>
        </div>
      )}
      {boxes.map(({ item, region }, k) => {
        const focused = item.id === focusId;
        const hot = item.id === hotId;
        if (!isBoxed(item) && !focused) return null;
        const [left, top, right, bottom] = region.box;
        const hover = (
          event: PointerEvent<HTMLButtonElement>,
          id: string | null
        ) => {
          // A tap would leave the article lit after the finger has gone.
          if (event.pointerType !== "touch") onHot(id);
        };
        return (
          <button
            key={k}
            type="button"
            className={cn(
              "absolute rounded-[2px] transition-[background-color,box-shadow] duration-150 ease-out motion-reduce:transition-none",
              hot && litBoxClass,
              // Over the dimming, the focused article is left clear and a lit one brightens instead of tinting.
              focused
                ? "group-data-[focused]/viewer:!bg-transparent group-data-[focused]/viewer:!shadow-none"
                : "group-data-[show]/viewer:bg-[rgb(133_89_15/0.12)] group-data-[show]/viewer:shadow-[inset_0_0_0_2px_rgb(133_89_15/0.65)]",
              hot && !focused && "group-data-[focused]/viewer:!bg-white/30"
            )}
            style={{
              left: `${left / 10}%`,
              top: `${top / 10}%`,
              width: `${(right - left) / 10}%`,
              height: `${(bottom - top) / 10}%`,
            }}
            data-box
            data-focus={focused || undefined}
            aria-pressed={focused}
            aria-label={t("read", { title: item.title })}
            title={item.title}
            onClick={() => onPick(item.id)}
            onPointerEnter={(event) => hover(event, item.id)}
            onPointerLeave={(event) => hover(event, null)}
            onFocus={() => onHot(item.id)}
            onBlur={() => onHot(null)}
          />
        );
      })}
    </div>
  );
  if (!note) return sheet;
  return (
    <>
      <p
        className={cn(
          "sticky start-0 mb-1 w-fit rounded bg-[#f4e7cf] px-3 py-1 text-sm text-branding-black",
          // Clear of a phone's controls, which cover the top of the first page.
          n === 1 && "max-md:mt-11"
        )}
      >
        {note.role === "duplicate"
          ? t("duplicatePage", { n: note.of })
          : t("strayPage")}
      </p>
      {sheet}
    </>
  );
});

const area = ({ region: { box } }: PageBox) =>
  (box[2] - box[0]) * (box[3] - box[1]);

const HINTED = "dhb-articles-hinted";
const HINT_LIT = {
  backgroundColor: "rgb(133 89 15 / 0.14)",
  boxShadow: "inset 0 0 0 2px rgb(133 89 15 / 0.6)",
};

/** Where the Scans should go; a new object each time, so that the same place can be asked for twice. */
export type ScanJump = { region: Region | null };

export default function ScanPane({
  issueKey,
  neighbours,
  pages,
  notes,
  items,
  activeId,
  jump,
  onRead,
}: {
  issueKey: string;
  /** The keys of the Issues before and after, whose Front Scans are fetched in advance. */
  neighbours: string[];
  pages: [number, number][];
  notes: PageNote[];
  items: Item[];
  activeId: string | null;
  jump: ScanJump | null;
  onRead: (id: string) => void;
}) {
  const t = useTranslations("DuHocBaoReader");
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [opened, setOpened] = useState<OpenScans | null>(null);
  const scans = opened?.list ?? null;
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [visible, setVisible] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [page, setPage] = useState(1);
  const [sheetWidth, setSheetWidth] = useState(0);
  const [hotId, setHotId] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const viewerRef = useRef<HTMLDivElement>(null);
  const [around, setAround] = useState<NearPages>({ seen: [], near: [] });
  const [settledPreviews, setSettledPreviews] = useState(new Set<number>());
  const [settledSharp, setSettledSharp] = useState(new Set<number>());
  /** Which of scanCopies the browser chose for these sheets at normal zoom. */
  const [copyIndex, setCopyIndex] = useState<number | null>(null);

  const allSettled = (some: number[]) =>
    some.length > 0 && some.every((n) => settledSharp.has(n));
  // The pages in view load first: the server is slow, and the rest would share the line.
  const viewReady = allSettled(around.seen);
  const nearReady = allSettled(around.near);
  const farPreviews = viewReady
    ? pages
        .map((_, k) => k + 1)
        .filter((n) => !settledPreviews.has(n))
        .slice(0, PREVIEWS_AT_ONCE)
    : [];

  // Focus follows every new place the Reader opens, and is the Scans' own to drop.
  const [focusId, setFocusId] = useState(activeId);
  const [followed, setFollowed] = useState({ activeId, jump });
  if (followed.activeId !== activeId || followed.jump !== jump) {
    setFollowed({ activeId, jump });
    setFocusId(activeId);
  }
  // Kept after focus ends, so the dimming and the bar fade out around the same article.
  const [shownId, setShownId] = useState(focusId);
  if (focusId !== null && focusId !== shownId) setShownId(focusId);
  const shown = items.find(({ id }) => id === shownId);
  const focused = focusId !== null && !!shown?.regions.length;

  // The middle of the view, as a share of the whole, so that resizing keeps the place.
  const middleRef = useRef({ x: 0.5, y: 0 });
  const pendingRef = useRef<ScanJump | null>(null);

  const remember = useCallback(() => {
    const el = scrollerRef.current!;
    if (!el.clientHeight) return;
    middleRef.current = {
      x: (el.scrollLeft + el.clientWidth / 2) / el.scrollWidth,
      y: (el.scrollTop + el.clientHeight / 2) / el.scrollHeight,
    };
  }, []);

  const lookAround = useCallback(() => {
    const el = scrollerRef.current!;
    // A phone's hidden pane shows no page, but the reader's place in it stands.
    if (!el.clientHeight) return;
    const from = el.getBoundingClientRect().top;
    const now = nearPages(
      Array.from(el.querySelectorAll("[data-page]"), (sheet) => {
        const { top, bottom } = sheet.getBoundingClientRect();
        return { top: top - from, bottom: bottom - from };
      }),
      el.clientHeight
    );
    setAround((was) =>
      was.seen.join() === now.seen.join() && was.near.join() === now.near.join()
        ? was
        : now
    );
  }, []);

  const settle = useCallback(() => {
    const el = scrollerRef.current!;
    if (!el.clientHeight) return;
    const target = pendingRef.current;
    pendingRef.current = null;
    if (!target) {
      el.scrollTop =
        middleRef.current.y * el.scrollHeight - el.clientHeight / 2;
      el.scrollLeft = middleRef.current.x * el.scrollWidth - el.clientWidth / 2;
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
      // Room for the reading bar, which covers the top of the view.
      el.scrollTop += to.top - from.top + (top / 1000) * to.height - 64;
      el.scrollLeft += to.left - from.left + (left / 1000) * to.width - 24;
    }
    remember();
  }, [remember]);

  useLayoutEffect(() => {
    if (!jump) return;
    pendingRef.current = jump;
    settle();
  }, [jump, settle]);

  useLayoutEffect(settle, [zoom, settle]);

  // After every settle above, so that a jump loads the page it lands on, not those it left.
  useLayoutEffect(lookAround, [jump, zoom, pages, lookAround]);

  const measure = useCallback(() => {
    const sheet = scrollerRef.current!.querySelector("[data-page]");
    setSheetWidth(sheet ? Math.ceil(sheet.getBoundingClientRect().width) : 0);
  }, []);
  useLayoutEffect(measure, [zoom, pages, measure]);

  useEffect(() => {
    const sized = new ResizeObserver(() => {
      setVisible(scrollerRef.current!.clientHeight > 0);
      settle();
      measure();
      lookAround();
    });
    sized.observe(scrollerRef.current!);
    return () => sized.disconnect();
  }, [settle, measure, lookAround]);

  useEffect(startScanCache, []);

  // A phone shows one pane at a time: Scans nobody has opened are not downloaded.
  const [wanted, setWanted] = useState<string | null>(null);
  useEffect(() => {
    if (visible) setWanted(issueKey);
  }, [visible, issueKey]);

  useEffect(() => {
    if (wanted !== issueKey) return;
    let dead = false;
    setFailed(false);
    Promise.all([
      fetchScans(issueKey),
      ...neighbours.map((each) => fetchScans(each).catch(() => [])),
    ])
      .then(([list, ...beside]) => {
        if (dead) return;
        openedIssue(list, beside);
        setOpened({ list, neighbours: beside });
      })
      .catch(() => {
        if (!dead) setFailed(true);
      });
    return () => {
      dead = true;
      setOpened(null);
    };
  }, [wanted, issueKey, neighbours, attempt]);

  const onPreviewSettled = useCallback(
    (n: number) =>
      setSettledPreviews((was) => (was.has(n) ? was : new Set(was).add(n))),
    []
  );
  const onSharpSettled = useCallback(
    (n: number, url: string | null) => {
      setSettledSharp((was) => (was.has(n) ? was : new Set(was).add(n)));
      const scan = scans?.[n - 1];
      // Zooming is a passing look, not the size the next Issue will open at.
      if (!url || !scan || zoom !== 1) return;
      const chosen = scanCopies(scan).findIndex((each) => each.url === url);
      if (chosen !== -1) setCopyIndex(chosen);
    },
    [scans, zoom]
  );

  useEffect(() => {
    if (!opened || !nearReady || copyIndex === null || !visible || zoom !== 1)
      return;
    void keepNeighbours(opened.neighbours, copyIndex);
    return stopNeighbours;
  }, [opened, nearReady, copyIndex, visible, zoom]);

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

  const holesByPage = useMemo(
    () =>
      pages.map((_, k) =>
        (shown?.regions ?? [])
          .filter(({ page }) => page === k + 1)
          .map(({ box }) => box)
      ),
    [pages, shown]
  );

  const pick = useCallback(
    (id: string) => {
      if (id === focusId) return setFocusId(null);
      setFocusId(id);
      onRead(id);
    },
    [focusId, onRead]
  );

  useEffect(() => {
    if (focusId === null) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setFocusId(null);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [focusId]);

  // The dimming fades as the article scrolls away, and focus ends once it has been gone a moment.
  useEffect(() => {
    const el = scrollerRef.current!;
    const style = viewerRef.current!.style;
    if (focusId === null) return;
    const spots = Array.from(el.querySelectorAll<HTMLElement>("[data-focus]"));
    if (!spots.length) return;
    const seen = new Map<Element, number>();
    let gone: number | undefined;
    const watch = new IntersectionObserver(
      (entries) => {
        for (const { target, intersectionRect: r } of entries)
          seen.set(target, r.width * r.height);
        let visible = 0;
        seen.forEach((each) => (visible += each));
        const total = spots.reduce((sum, spot) => {
          const r = spot.getBoundingClientRect();
          return sum + r.width * r.height;
        }, 0);
        // An article taller than the view can never be wholly in it.
        const room = Math.min(total, el.clientWidth * el.clientHeight);
        const share = room ? visible / room : 0;
        style.setProperty("--dim-share", String(Math.min(1, share * 2)));
        window.clearTimeout(gone);
        if (visible === 0)
          gone = window.setTimeout(() => {
            // A phone's hidden pane shows nothing, which is not scrolling away.
            if (el.clientHeight > 0) setFocusId(null);
          }, 1000);
      },
      { root: el, threshold: Array.from({ length: 21 }, (_, k) => k / 20) }
    );
    spots.forEach((spot) => watch.observe(spot));
    return () => {
      watch.disconnect();
      window.clearTimeout(gone);
      style.removeProperty("--dim-share");
    };
  }, [focusId]);

  // The articles flash once, the first time anyone opens the Scans, to show they can be clicked.
  const loaded = scans !== null;
  useEffect(() => {
    if (!loaded) return;
    try {
      if (localStorage.getItem(HINTED)) return;
      localStorage.setItem(HINTED, "1");
    } catch {
      return;
    }
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const flashes = Array.from(
      scrollerRef.current!.querySelectorAll("[data-box]")
    ).map((box) =>
      box.animate(
        [
          { offset: 0.3, easing: "ease-in-out", ...HINT_LIT },
          { offset: 0.6, easing: "ease-in-out", ...HINT_LIT },
        ],
        { duration: 1600, easing: "linear" }
      )
    );
    return () => flashes.forEach((flash) => flash.cancel());
  }, [loaded]);

  const restRef = useRef<number>();
  useEffect(() => () => window.clearTimeout(restRef.current), [lookAround]);

  const onScroll = () => {
    remember();
    window.clearTimeout(restRef.current);
    restRef.current = window.setTimeout(lookAround, SCROLL_REST);
    const el = scrollerRef.current!;
    const line = el.getBoundingClientRect().top + el.clientHeight / 2;
    let seen = 1;
    el.querySelectorAll<HTMLElement>("[data-page]").forEach((sheet) => {
      if (sheet.getBoundingClientRect().top <= line)
        seen = Number(sheet.dataset.page);
    });
    setPage(seen);
  };

  return (
    <div
      ref={viewerRef}
      className="group/viewer relative h-full bg-branding-gray"
      data-focused={focused || undefined}
      data-show={showAll || undefined}
    >
      <div
        ref={scrollerRef}
        className="h-full overflow-auto overscroll-contain p-3 [scrollbar-gutter:stable]"
        onScroll={onScroll}
        onClick={(event) => {
          if (focusId !== null && !(event.target as Element).closest("button"))
            setFocusId(null);
        }}
      >
        {pages.map((size, k) => (
          <Sheet
            key={k}
            n={k + 1}
            size={size}
            note={notes.find((note) => note.page === k + 1)}
            scan={scans?.[k]}
            width={sheetWidth}
            previewed={
              around.near.includes(k + 1) || farPreviews.includes(k + 1)
            }
            sharp={
              around.seen.includes(k + 1) ||
              (viewReady && around.near.includes(k + 1))
            }
            inView={around.seen.includes(k + 1)}
            boxes={boxesByPage[k]}
            holes={holesByPage[k]}
            dimmed={focused}
            focusId={focusId}
            hotId={hotId}
            zoom={zoom}
            onPick={pick}
            onHot={setHotId}
            onPreviewSettled={onPreviewSettled}
            onSharpSettled={onSharpSettled}
          />
        ))}
      </div>
      {!scans && (
        <div
          className="absolute inset-x-0 top-3 mx-auto w-fit rounded-lg bg-white px-4 py-2 text-sm shadow-[0_1px_4px_rgb(0_0_0/0.3)]"
          role="status"
        >
          {failed ? (
            <>
              {t("loadFailed")}{" "}
              <button
                type="button"
                className={retryClass}
                onClick={() => setAttempt(attempt + 1)}
              >
                {t("retry")}
              </button>
            </>
          ) : (
            t("loading")
          )}
        </div>
      )}
      <button
        type="button"
        className={cn(
          "group/bar pointer-events-none absolute inset-x-0 top-0 z-[1] flex min-h-11 -translate-y-[110%] items-center gap-2.5 border-b-2 border-[#85590f] bg-white px-4 py-2 text-start text-sm text-branding-black shadow-[0_2px_6px_rgb(0_0_0/0.15)] transition-transform duration-200 ease-out focus-visible:![outline-offset:-4px] motion-reduce:transition-none",
          focused && "pointer-events-auto translate-y-0"
        )}
        aria-hidden={!focused}
        tabIndex={focused ? 0 : -1}
        aria-label={
          shown ? t("stopReading", { title: shown.title }) : undefined
        }
        onClick={() => setFocusId(null)}
      >
        <span
          className="size-2 flex-none rounded-full bg-[#85590f]"
          aria-hidden
        />
        <span className="min-w-0 flex-1 truncate font-semibold">
          <span className="font-normal text-[#595959]">{t("reading")}</span>{" "}
          {shown?.title}
        </span>
        <X
          className={cn(
            "box-content h-4 w-4 shrink-0 rounded-full p-1.5 transition-colors duration-150 ease-out group-hover/bar:bg-[#f4e7cf] group-hover/bar:text-[#85590f] motion-reduce:transition-none",
            focused && hotId === focusId && "bg-[#f4e7cf] text-[#85590f]"
          )}
          aria-hidden
        />
      </button>
      {/* On a phone the controls sit at the top, where the reading bar comes down. */}
      <div
        className={cn(
          "absolute end-6 flex items-center gap-1 rounded-lg border border-[#d9d9d9] bg-white px-1 text-sm tabular-nums text-branding-black shadow-[0_1px_4px_rgb(0_0_0/0.12)] md:bottom-3 md:top-auto",
          focused ? "top-14" : "top-3"
        )}
      >
        <button
          type="button"
          className={controlClass}
          aria-label={t("showArticles")}
          title={t("showArticles")}
          aria-pressed={showAll}
          onClick={() => setShowAll(!showAll)}
        >
          <LayoutGrid className="h-4 w-4" aria-hidden />
        </button>
        <button
          type="button"
          className={controlClass}
          aria-label={t("zoomOut")}
          disabled={zoom <= 1}
          onClick={() => setZoom(zoom - 0.5)}
        >
          <Minus className="h-4 w-4" aria-hidden />
        </button>
        <span>{Math.round(zoom * 100)}%</span>
        <button
          type="button"
          className={controlClass}
          aria-label={t("zoomIn")}
          disabled={zoom >= 3}
          onClick={() => setZoom(zoom + 0.5)}
        >
          <Plus className="h-4 w-4" aria-hidden />
        </button>
        <span className="px-2">
          {t("page", { n: page, total: pages.length || "–" })}
        </span>
      </div>
    </div>
  );
}

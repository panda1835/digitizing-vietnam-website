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
  type ReactNode,
} from "react";
import { useTranslations } from "next-intl";
import { X } from "lucide-react";

import { cn } from "@/lib/utils";
import {
  ADVERTISEMENTS,
  fetchScans,
  scanAt,
  scanCopies,
  scanPreview,
  type Item,
  type Region,
  type Scan,
} from "../_data/issues";
import {
  keepFrontScans,
  openedIssue,
  startScanCache,
  stopFrontScans,
} from "../_data/scanCache";
import Thumbnails from "./Thumbnails";

type PageBox = { item: Item; region: Region };

const retryClass = "text-[#85590f] underline";
const litBoxClass =
  "bg-[rgb(133_89_15/0.12)] shadow-[inset_0_0_0_2px_rgb(133_89_15/0.65)]";

const srcSetFor = (scan: Scan) =>
  scanCopies(scan)
    .map(({ url, width }) => `${url} ${width}w`)
    .join(", ");

const Sheet = memo(function Sheet({
  n,
  size,
  scan,
  width,
  inView,
  boxes,
  holes,
  dimmed,
  focusId,
  hotId,
  zoom,
  onPick,
  onHot,
}: {
  n: number;
  size: [number, number];
  scan: Scan | undefined;
  /** The sheet's width on screen, in CSS pixels; 0 until measured. */
  width: number;
  inView: boolean;
  boxes: PageBox[];
  /** The focused Item's Regions on this page, left bright by the dimming. */
  holes: Region["box"][];
  dimmed: boolean;
  focusId: number | null;
  hotId: number | null;
  zoom: number;
  onPick: (id: number) => void;
  onHot: (id: number | null) => void;
}) {
  const t = useTranslations("NuGioiChungReader");
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const mask = `ngc-mask-${useId()}`;

  return (
    <div
      data-page={n}
      className="relative mb-6 bg-white shadow-[0_1px_3px_rgb(0_0_0/0.2)] [&>img]:absolute [&>img]:inset-0 [&>img]:size-full"
      style={{
        width: `${zoom * 100}%`,
        aspectRatio: `${size[0]} / ${size[1]}`,
      }}
    >
      {/* eslint-disable @next/next/no-img-element -- the IIIF server already serves the sizes we want, and the optimizer would fetch each Scan again. */}
      {scan && <img src={scanPreview(scan)} alt="" decoding="async" />}
      {scan && width > 0 && !failed && (
        // The preview stays underneath until this copy arrives.
        <img
          key={attempt}
          src={scanAt(scan, "full")}
          srcSet={srcSetFor(scan)}
          sizes={`${width}px`}
          alt=""
          decoding="async"
          fetchPriority={inView ? "high" : "auto"}
          onError={() => setFailed(true)}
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
        const [left, top, right, bottom] = region.box;
        const hover = (
          event: PointerEvent<HTMLButtonElement>,
          id: number | null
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
});

const area = ({ region: { box } }: PageBox) =>
  (box[2] - box[0]) * (box[3] - box[1]);

const HINTED = "ngc-articles-hinted";
const HINT_LIT = {
  backgroundColor: "rgb(133 89 15 / 0.14)",
  boxShadow: "inset 0 0 0 2px rgb(133 89 15 / 0.6)",
};

/** Where the Scans should go; a new object each time, so that the same place can be asked for twice. */
export type ScanJump = { region: Region | null } | { page: number };

export default function ScanPane({
  so,
  locale,
  pages,
  items,
  activeId,
  jump,
  zoom,
  page,
  showAll,
  thumbnails,
  controls,
  onPage,
  onGoToPage,
  onRead,
}: {
  so: number;
  locale: string;
  pages: [number, number][];
  items: Item[];
  activeId: number | null;
  jump: ScanJump | null;
  zoom: number;
  /** The page in view, as last reported through `onPage`. */
  page: number;
  showAll: boolean;
  thumbnails: boolean;
  /** What floats over the Scans on a phone. */
  controls: ReactNode;
  onPage: (page: number) => void;
  /** Asks for a page, which comes back as a `jump`. */
  onGoToPage: (page: number) => void;
  onRead: (id: number) => void;
}) {
  const t = useTranslations("NuGioiChungReader");
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [scans, setScans] = useState<Scan[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [visible, setVisible] = useState(false);
  const [sheetWidth, setSheetWidth] = useState(0);
  const [hotId, setHotId] = useState<number | null>(null);
  const viewerRef = useRef<HTMLDivElement>(null);

  // Focus follows every new Item the Reader opens, and is the Scans' own to drop.
  const [focusId, setFocusId] = useState(activeId);
  const [followed, setFollowed] = useState({ activeId, jump });
  if (followed.activeId !== activeId || followed.jump !== jump) {
    setFollowed({ activeId, jump });
    if (followed.activeId !== activeId || !jump || "region" in jump)
      setFocusId(activeId);
  }
  // Kept after focus ends, so the dimming and the bar fade out around the same article.
  const [shownId, setShownId] = useState(focusId);
  if (focusId !== null && focusId !== shownId) setShownId(focusId);
  const articles = useMemo(
    () =>
      items.filter(
        ({ muc, regions }) =>
          muc !== ADVERTISEMENTS &&
          // The front page is one Item, whose box would cover nearly all of it.
          !regions.some(({ page }) => page === 1)
      ),
    [items]
  );
  const shown = articles.find(({ id }) => id === shownId);
  // While its article is scrolled out of view the focus only rests, and returns with it.
  const [away, setAway] = useState(false);
  const focused = focusId !== null && !!shown?.regions.length && !away;

  // The middle of the view, so that resizing keeps the place: across, as a share
  // of the whole; down, as a share of one page, since the gaps between pages don't scale.
  const middleRef = useRef({ x: 0.5, page: 1, y: 0 });
  const settledRef = useRef({ width: 0, height: 0 });
  const pendingRef = useRef<ScanJump | null>(null);
  // A page the reader asked for may be too short, or too near the end, to reach
  // the middle of the view; it is still the current one until they scroll.
  const askedRef = useRef<{ page: number; top: number } | null>(null);

  const remember = useCallback(() => {
    const el = scrollerRef.current!;
    if (!el.clientHeight) return;
    // In a view that has just changed size the browser may scroll by itself,
    // before the place is restored; that is not where the reader was.
    const { width, height: viewHeight } = settledRef.current;
    if (el.clientWidth !== width || el.clientHeight !== viewHeight) return;
    const line = el.getBoundingClientRect().top + el.clientHeight / 2;
    const sheets = Array.from(el.querySelectorAll<HTMLElement>("[data-page]"));
    const seen =
      sheets.filter((each) => each.getBoundingClientRect().top <= line).pop() ??
      sheets[0];
    const { top, height } = seen.getBoundingClientRect();
    const seenPage = Number(seen.dataset.page);
    middleRef.current = {
      x: (el.scrollLeft + el.clientWidth / 2) / el.scrollWidth,
      page: seenPage,
      y: (line - top) / height,
    };
    const asked = askedRef.current;
    if (asked && Math.abs(asked.top - el.scrollTop) < 2)
      return onPage(asked.page);
    askedRef.current = null;
    onPage(seenPage);
  }, [onPage]);

  const settle = useCallback(() => {
    const el = scrollerRef.current!;
    if (!el.clientHeight) return;
    settledRef.current = { width: el.clientWidth, height: el.clientHeight };
    const target = pendingRef.current;
    pendingRef.current = null;
    if (!target) {
      const { x, page: kept, y } = middleRef.current;
      const { top, height } = el
        .querySelector(`[data-page="${kept}"]`)!
        .getBoundingClientRect();
      el.scrollTop +=
        top +
        y * height -
        (el.getBoundingClientRect().top + el.clientHeight / 2);
      el.scrollLeft = x * el.scrollWidth - el.clientWidth / 2;
      return;
    }
    askedRef.current = null;
    const n = "page" in target ? target.page : target.region?.page;
    const sheet = el.querySelector<HTMLElement>(`[data-page="${n}"]`);
    if (!sheet) el.scrollTo({ top: 0, left: 0 });
    else {
      const from = el.getBoundingClientRect();
      const to = sheet.getBoundingClientRect();
      if ("page" in target) {
        el.scrollTop += to.top - from.top - 12;
        askedRef.current = { page: target.page, top: el.scrollTop };
      } else {
        const [left, top] = target.region!.box;
        // Room for the reading bar, which covers the top of the view.
        el.scrollTop += to.top - from.top + (top / 1000) * to.height - 64;
        el.scrollLeft += to.left - from.left + (left / 1000) * to.width - 24;
      }
    }
    remember();
  }, [remember]);

  useLayoutEffect(() => {
    if (!jump) return;
    pendingRef.current = jump;
    settle();
  }, [jump, settle]);

  useLayoutEffect(settle, [zoom, settle]);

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
    });
    sized.observe(scrollerRef.current!);
    return () => sized.disconnect();
  }, [settle, measure]);

  useEffect(startScanCache, []);

  // A phone shows one pane at a time: Scans nobody has opened are not downloaded.
  const [wanted, setWanted] = useState<number | null>(null);
  useEffect(() => {
    if (visible) setWanted(so);
  }, [visible, so]);

  useEffect(() => {
    if (wanted !== so) return;
    let dead = false;
    setFailed(false);
    fetchScans(so, locale)
      .then((list) => {
        if (dead) return;
        openedIssue(list);
        setScans(list);
      })
      .catch(() => {
        if (!dead) setFailed(true);
      });
    return () => {
      dead = true;
      setScans(null);
    };
  }, [wanted, so, locale, attempt]);

  // Only once the open Issue's own Scans are in, so as not to slow them, and
  // only at normal zoom: zooming is a passing look, not the reader's usual size.
  useEffect(() => {
    if (!scans || sheetWidth === 0 || zoom !== 1) return;
    let dead = false;
    const shown = Array.from(
      scrollerRef.current!.querySelectorAll<HTMLImageElement>("img[srcset]")
    );
    Promise.all(
      shown.map(
        (img) =>
          img.complete ||
          new Promise((done) => {
            img.addEventListener("load", done, { once: true });
            img.addEventListener("error", done, { once: true });
          })
      )
    ).then(() => {
      if (!dead) keepFrontScans(locale, sheetWidth * window.devicePixelRatio);
    });
    return () => {
      dead = true;
      stopFrontScans();
    };
  }, [scans, sheetWidth, zoom, locale]);

  const boxesByPage = useMemo(
    () =>
      pages.map((_, k) =>
        articles
          .flatMap((item) => item.regions.map((region) => ({ item, region })))
          .filter(({ region }) => region.page === k + 1)
          // Later boxes lie on top: where two overlap, the smaller gets the click.
          .sort((a, b) => area(b) - area(a))
      ),
    [pages, articles]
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
    (id: number) => {
      if (id === focusId) return setFocusId(null);
      setFocusId(id);
      onRead(id);
    },
    [focusId, onRead]
  );

  useEffect(() => {
    if (!focused) return;
    const onKey = (event: KeyboardEvent) => {
      // An Esc that closed a drop-down or a pop-up has done its one thing.
      if (event.key !== "Escape" || event.defaultPrevented) return;
      event.preventDefault();
      setFocusId(null);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [focused]);

  // The dimming fades as the article scrolls away, and returns when it does.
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
        // The best-seen Region decides: an article over several pages is never
        // in view as a whole, nor is a Region taller than the view.
        let share = 0;
        seen.forEach((visible, spot) => {
          const { width, height } = spot.getBoundingClientRect();
          const room = Math.min(
            width * height,
            el.clientWidth * el.clientHeight
          );
          if (room) share = Math.max(share, visible / room);
        });
        style.setProperty("--dim-share", String(Math.min(1, share * 2)));
        window.clearTimeout(gone);
        if (share > 0) setAway(false);
        else
          gone = window.setTimeout(() => {
            // A phone's hidden pane shows nothing, which is not scrolling away.
            if (el.clientHeight > 0) setAway(true);
          }, 1000);
      },
      { root: el, threshold: Array.from({ length: 21 }, (_, k) => k / 20) }
    );
    spots.forEach((spot) => watch.observe(spot));
    return () => {
      watch.disconnect();
      window.clearTimeout(gone);
      style.removeProperty("--dim-share");
      setAway(false);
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

  return (
    <div className="flex h-full">
      {thumbnails && (
        <Thumbnails
          scans={scans}
          count={pages.length}
          page={page}
          onPick={onGoToPage}
        />
      )}
      <div
        ref={viewerRef}
        className="group/viewer relative h-full min-w-0 flex-1 overflow-hidden bg-[#f7f7f7]"
        data-focused={focused || undefined}
        data-show={showAll || undefined}
      >
        <div
          ref={scrollerRef}
          className="h-full overflow-auto p-3 [scrollbar-gutter:stable] max-md:pb-20 md:overscroll-contain md:p-6 xl:p-10"
          onScroll={remember}
          onClick={(event) => {
            if (focused && !(event.target as Element).closest("button"))
              setFocusId(null);
          }}
        >
          {pages.map((size, k) => (
            <Sheet
              key={`${locale}-${so}-${k}`}
              n={k + 1}
              size={size}
              scan={scans?.[k]}
              width={sheetWidth}
              // Every page starts loading at once; the one in view goes first.
              inView={page === k + 1}
              boxes={boxesByPage[k]}
              holes={holesByPage[k]}
              dimmed={focused}
              focusId={focusId}
              hotId={hotId}
              zoom={zoom}
              onPick={pick}
              onHot={setHotId}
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
        {/* A phone has no room for these in the toolbar; they make way for the reading bar. */}
        <div
          className={cn(
            "absolute end-3 flex items-center gap-1 rounded-lg border border-[#dfdfdf] bg-white p-1 text-sm shadow-[0_1px_4px_rgb(0_0_0/0.12)] md:hidden",
            focused ? "top-14" : "top-3"
          )}
        >
          {controls}
        </div>
      </div>
    </div>
  );
}

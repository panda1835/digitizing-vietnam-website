"use client";

import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { flushSync } from "react-dom";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { toast } from "sonner";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { merriweather } from "@/fonts/merriweather";
import { cn } from "@/lib/utils";
import {
  fetchContents,
  fetchDetails,
  fetchIssue,
  formatIssueDate,
  queryFor,
  type IssueContents,
  type IssueData,
  type IssueDetails,
} from "../_data/issues";
import { plainText } from "../_data/itemText";
import {
  search,
  stepFrom,
  type Search,
  type SearchResult,
} from "../_data/search";
import Contents from "./Contents";
import Details from "./Details";
import { hitRanges } from "./hitRanges";
import IconButton from "./IconButton";
import PickMenu from "./PickMenu";
import {
  FullScreenButton,
  LayoutToggle,
  PageField,
  ShowArticles,
  ZoomControls,
} from "./ScanControls";
import SearchField from "./SearchField";
import SearchResults from "./SearchResults";
import ScanPane, { type ScanJump } from "./ScanPane";
import TextPane, { articleId } from "./TextPane";
import { useFullScreen } from "./useFullScreen";
import { hitStyles, useHitMarks } from "./useHitMarks";
import { useMedia } from "./useMedia";

/** The side a phone shows; wider windows show both. */
type Pane = "panel" | "scan";
type Tab = "contents" | "ocr" | "details";

/**
 * A place the reader asked for; a new object each time, so that the same
 * place can be asked for twice. `land` puts the text at the current Hit
 * rather than the article's top.
 */
type Target = {
  so: number;
  id: number | null;
  move: "both" | "text" | "scan";
  land?: boolean;
};

/** A search the reader has run, and the Issue open when they ran it. */
type Run = { query: string; so: number };

const FIRST_ISSUE = 1;
/** The Scans' share of the width, in percent. */
const SPLIT = { start: 63, min: 25, max: 80, step: 2 };
/** The room the thumbnails and a readable Scan need, in pixels. */
const SCANS_MIN = 400;
/** The room left above an article the text is scrolled to. */
const ABOVE = 8;

const numberOrNull = (value: string | null) =>
  value && /^\d+$/.test(value) ? Number(value) : null;

function targetFrom(params: { get(name: string): string | null }): Target {
  // An unreadable number is kept as one no Issue or Item has, so it is reported as missing.
  const read = (name: string) =>
    params.get(name) === null ? null : numberOrNull(params.get(name)) ?? -1;
  return { so: read("so") ?? FIRST_ISSUE, id: read("id"), move: "both" };
}

/** The current Hit's place on the page, if it is in the article `id`. */
function currentHitRange(
  found: Search | null,
  current: Search["steps"][number] | null,
  id: number
) {
  if (!found || !current || current.id !== id) return null;
  const result = found.groups
    .find((group) => group.so === current.so)
    ?.results.find(({ item }) => item.id === id);
  return result ? hitRanges(result)[current.hit] : null;
}

/** Scrolls a Hit to a third of the way down the text's panel. */
function landOn(hit: Range, scroller: HTMLElement) {
  scroller.scrollTop +=
    hit.getBoundingClientRect().top -
    scroller.getBoundingClientRect().top -
    scroller.clientHeight / 3;
}

const issueArrowClass = "border border-[#dfdfdf] max-md:size-9";
const ruleClass = "h-[27px] w-px shrink-0 bg-[#dfdfdf] max-lg:hidden";
// All the panels stay laid out, one over another, so that each keeps its place.
const panelClass =
  "absolute inset-0 mt-0 overflow-y-auto focus-visible:ring-0 focus-visible:ring-offset-0 focus-visible:![outline-offset:-2px] data-[state=inactive]:invisible";
const tabClass =
  "h-full flex-1 rounded-none border-b-2 border-transparent px-2 text-base font-normal text-[#191919] focus-visible:ring-0 focus-visible:ring-offset-0 focus-visible:![outline-offset:-4px] data-[state=active]:border-[#a5711c] data-[state=active]:bg-transparent data-[state=active]:font-medium data-[state=active]:text-[#85590f] data-[state=active]:shadow-none hover:text-[#85590f] motion-reduce:transition-none md:text-lg";
const statusClass =
  "p-6 text-[#595959] [&_button]:text-[#85590f] [&_button]:underline";

export default function Reader() {
  const t = useTranslations("NuGioiChungReader");
  const locale = useLocale();
  const params = useSearchParams();

  const [contents, setContents] = useState<IssueContents[] | null>(null);
  const [loaded, setLoaded] = useState<{ so: number; data: IssueData } | null>(
    null
  );
  const [failed, setFailed] = useState(false);
  const [details, setDetails] = useState<IssueDetails | null>(null);
  const [detailsFailed, setDetailsFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [target, setTarget] = useState<Target>(() => targetFrom(params));
  // Items are numbered within their Issue, so an id alone would mark one in the next Issue too.
  const [active, setActive] = useState<{ so: number; id: number } | null>(null);
  const [pane, setPane] = useState<Pane>("panel");
  const [tab, setTab] = useState<Tab>(() =>
    targetFrom(params).id === null ? "contents" : "ocr"
  );
  const [zoom, setZoom] = useState(1);
  const [page, setPage] = useState(1);
  const [showAll, setShowAll] = useState(false);
  // Null until the reader chooses; the window's width decides meanwhile.
  const [thumbnailsAsked, setThumbnailsAsked] = useState<boolean | null>(null);
  const [jump, setJump] = useState<ScanJump | null>(null);
  const [resultsOpen, setResultsOpen] = useState(false);
  const [split, setSplit] = useState(SPLIT.start);
  const [query, setQuery] = useState("");
  const [run, setRun] = useState<Run | null>(null);
  const [step, setStep] = useState(-1);
  const [unfolded, setUnfolded] = useState(false);
  const [library, setLibrary] = useState<Record<number, IssueData>>({});
  const [libraryFailed, setLibraryFailed] = useState(false);
  const [announcement, setAnnouncement] = useState("");

  const rootRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const contentsRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLDivElement>(null);
  const detailsRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLDivElement>(null);
  const panesRef = useRef<HTMLDivElement>(null);
  const handledRef = useRef<Target | null>(null);
  const lastSoRef = useRef<number | null>(null);
  const fieldRef = useRef<HTMLInputElement>(null);
  const quietFocusRef = useRef(false);
  const marksLayerRef = useRef<HTMLDivElement>(null);
  const resultsId = useId();

  const issue = contents?.find(({ so }) => so === target.so);
  const data = loaded && loaded.so === issue?.so ? loaded.data : null;
  const so = issue?.so ?? FIRST_ISSUE;
  const activeId = active?.so === issue?.so ? active?.id ?? null : null;
  const at = contents && issue ? contents.indexOf(issue) : -1;
  const previous = at > 0 ? contents![at - 1] : null;
  const next = at >= 0 ? contents![at + 1] ?? null : null;

  const libraryCount = contents
    ? contents.filter((each) => library[each.so]).length
    : 0;
  const libraryReady = !!contents && libraryCount === contents.length;
  const found: Search | null = useMemo(
    () =>
      run && contents && libraryReady
        ? search(
            contents.map((each) => ({
              so: each.so,
              items: library[each.so].items,
            })),
            run.query,
            run.so
          )
        : null,
    [run, contents, libraryReady, library]
  );
  const current = found && step >= 0 ? found.steps[step] ?? null : null;
  const { full, toggle: toggleFull } = useFullScreen(cardRef);
  const isPhone = !useMedia("(min-width: 768px)");
  const isWide = useMedia("(min-width: 1280px)");
  const thumbnails = !isPhone && (thumbnailsAsked ?? isWide);
  const stale = run !== null && query.trim() !== run.query;

  // ---- The site's nav bar, which the card sits below ----

  // The shared layout owns the nav bar; it is pinned only while this page is mounted.
  useLayoutEffect(() => {
    const header = document.querySelector("header");
    if (!header) return;
    const { position, top, zIndex } = header.style;
    Object.assign(header.style, { position: "sticky", top: "0", zIndex: "50" });
    return () => {
      Object.assign(header.style, { position, top, zIndex });
    };
  }, []);

  useLayoutEffect(() => {
    const header = document.querySelector("header");
    const { style } = document.documentElement;
    const measure = () =>
      style.setProperty("--ngc-nav", `${header?.offsetHeight ?? 0}px`);
    measure();
    const sized = new ResizeObserver(measure);
    if (header) sized.observe(header);
    return () => {
      sized.disconnect();
      style.removeProperty("--ngc-nav");
    };
  }, []);

  useEffect(() => {
    let dead = false;
    fetchContents()
      .then((list) => !dead && setContents(list))
      .catch(() => !dead && setFailed(true));
    return () => {
      dead = true;
    };
  }, [attempt]);

  useEffect(() => {
    let dead = false;
    fetchDetails()
      .then((all) => !dead && setDetails(all))
      .catch(() => !dead && setDetailsFailed(true));
    return () => {
      dead = true;
    };
  }, [attempt]);

  const issueKey = issue?.key;
  const issueSo = issue?.so;
  useEffect(() => {
    if (!issueKey || issueSo === undefined) return;
    let dead = false;
    fetchIssue(issueKey)
      .then((loadedData) => {
        if (!dead) setLoaded({ so: issueSo, data: loadedData });
      })
      .catch(() => !dead && setFailed(true));
    return () => {
      dead = true;
    };
  }, [issueKey, issueSo, attempt]);

  const retry = useCallback(() => {
    setFailed(false);
    setDetailsFailed(false);
    setAttempt((n) => n + 1);
  }, []);

  // The page opens links itself; the browser's own restoring would fight it on Back.
  useEffect(() => {
    const before = window.history.scrollRestoration;
    window.history.scrollRestoration = "manual";
    const { pathname } = window.location;
    const onPop = () => {
      // Back may also be leaving for another page, whose query isn't ours.
      if (window.location.pathname !== pathname) return;
      retry();
      setPane("panel");
      const back = targetFrom(new URLSearchParams(window.location.search));
      if (back.id !== null) setTab("ocr");
      setTarget(back);
    };
    window.addEventListener("popstate", onPop);
    return () => {
      window.history.scrollRestoration = before;
      window.removeEventListener("popstate", onPop);
    };
  }, [retry]);

  const go = useCallback(
    (next: Target, history: "push" | "replace") => {
      const query = queryFor(next.so, next.id);
      if (query !== window.location.search)
        window.history[history === "push" ? "pushState" : "replaceState"](
          null,
          "",
          query
        );
      retry();
      if (next.id !== null) setTab("ocr");
      setTarget(next);
    },
    [retry]
  );

  useLayoutEffect(() => {
    if (!contents || handledRef.current === target) return;

    if (!issue) {
      toast.error(t("issueNotFound"), { id: "ngc-missing" });
      setTab("contents");
      go({ so: FIRST_ISSUE, id: null, move: "both" }, "replace");
      return;
    }
    if (!data) return;
    handledRef.current = target;

    const item = data.items.find(({ id }) => id === target.id);
    if (target.id !== null && !item) {
      toast.error(t("itemNotFound"), { id: "ngc-missing" });
      setTab("contents");
      window.history.replaceState(null, "", queryFor(target.so, null));
    }
    setActive(item ? { so: target.so, id: item.id } : null);

    const first = lastSoRef.current === null;
    const opened = lastSoRef.current !== target.so;
    lastSoRef.current = target.so;

    const scroller = textRef.current!;
    const article = item && document.getElementById(articleId(item.id));
    if (!article) scroller.scrollTop = 0;
    // A pick from the text leaves the text where the reader is.
    else if (target.move !== "scan") {
      const hit = target.land ? currentHitRange(found, current, item.id) : null;
      const place = () => {
        // Only a link's arrival moves the window; after that the card stays put.
        if (first)
          rootRef.current!.scrollIntoView({
            block: "start",
            behavior: "instant",
          });
        if (hit) landOn(hit, scroller);
        else
          scroller.scrollTop +=
            article.getBoundingClientRect().top -
            scroller.getBoundingClientRect().top -
            ABOVE;
      };
      place();
      // Stepping from the search field keeps the field, so Enter goes on stepping.
      if (!(target.land && searchRef.current!.contains(document.activeElement)))
        article.focus({ preventScroll: true });
      // Text set in a font still on its way reflows when the font arrives.
      const at = scroller.scrollTop;
      const windowAt = window.scrollY;
      document.fonts.ready.then(() => {
        if (
          handledRef.current === target &&
          scroller.scrollTop === at &&
          window.scrollY === windowAt
        )
          place();
      });
    }
    if (target.move !== "text") {
      const region = item?.regions[0] ?? null;
      // An Item code couldn't place leaves the Scans alone, unless its Issue has just opened.
      if (region || !item || opened) setJump({ region });
      else if (target.move === "scan")
        toast(t("noRegions"), { id: "ngc-no-regions" });
    }
  }, [contents, data, issue, target, t, go, found, current]);

  const read = useCallback(
    (id: number) => {
      setPane("panel");
      go({ so, id, move: "text" }, "replace");
    },
    [go, so]
  );
  const pickFromText = useCallback(
    (id: number) => go({ so, id, move: "scan" }, "replace"),
    [go, so]
  );
  const pickFromContents = useCallback(
    (id: number) => go({ so, id, move: "both" }, "push"),
    [go, so]
  );
  const openIssue = (picked: number) => {
    if (picked !== so) go({ so: picked, id: null, move: "both" }, "push");
  };
  const linkTo = useCallback(
    (id: number) => {
      const { origin, pathname } = window.location;
      return `${origin}${pathname}${queryFor(so, id)}`;
    },
    [so]
  );
  const copyLink = useCallback(
    async (id: number) => {
      try {
        await navigator.clipboard.writeText(linkTo(id));
        toast.success(t("linkCopied"));
      } catch {
        toast.error(t("copyLinkFailed"));
      }
    },
    [t, linkTo]
  );
  const items = data?.items;
  const date = issue?.date;
  const copyText = useCallback(
    async (id: number) => {
      const item = items?.find((each) => each.id === id);
      if (!item || !date) return;
      try {
        await navigator.clipboard.writeText(
          `${plainText(item.markdown)}\n\n${t("cite", {
            so,
            date: formatIssueDate(date, locale),
          })}\n${linkTo(id)}`
        );
        toast.success(t("textCopied"));
      } catch {
        toast.error(t("copyTextFailed"));
      }
    },
    [items, date, t, so, locale, linkTo]
  );

  // ---- Search: the field, its results, and stepping ----

  const focusField = useCallback((quietly: boolean) => {
    quietFocusRef.current = quietly;
    flushSync(() => setUnfolded(true));
    fieldRef.current?.focus();
    quietFocusRef.current = false;
  }, []);

  const loadLibrary = useCallback(() => {
    if (!contents) return;
    setLibraryFailed(false);
    for (const { so: each, key } of contents)
      fetchIssue(key)
        .then((loadedData) =>
          setLibrary((all) =>
            all[each] ? all : { ...all, [each]: loadedData }
          )
        )
        .catch(() => setLibraryFailed(true));
  }, [contents]);

  const clearSearch = () => {
    setQuery("");
    setRun(null);
    setStep(-1);
    setAnnouncement("");
    setResultsOpen(false);
  };

  const goToStep = (n: number, history: "push" | "replace") => {
    const to = found?.steps[n];
    if (!found || !to) return;
    setStep(n);
    setPane("panel");
    setAnnouncement(t("stepStatus", { n: n + 1, total: found.hitCount }));
    const sameArticle = to.so === so && to.id === activeId;
    go(
      { so: to.so, id: to.id, move: sameArticle ? "text" : "both", land: true },
      history
    );
  };

  const stepBy = (by: 1 | -1) => {
    if (!found?.hitCount) return;
    const n =
      step < 0
        ? by === 1
          ? 0
          : found.hitCount - 1
        : stepFrom(found, step, by);
    setResultsOpen(false);
    goToStep(n, "replace");
  };

  const submit = (back: boolean) => {
    const asked = query.trim();
    if (!asked) return clearSearch();
    if (run && asked === run.query) {
      if (found) stepBy(back ? -1 : 1);
      else setResultsOpen(true);
      return;
    }
    setRun({ query: asked, so });
    setStep(-1);
    setResultsOpen(true);
    loadLibrary();
  };

  const pickResult = (result: SearchResult) => {
    setResultsOpen(false);
    goToStep(
      found?.steps.findIndex(
        (each) => each.so === result.so && each.id === result.item.id
      ) ?? -1,
      "push"
    );
  };

  useEffect(() => {
    if (!found) return;
    setAnnouncement(
      found.resultCount
        ? t("searchCount", {
            results: found.resultCount,
            issues: found.issueCount,
          })
        : t("noResults", { query: found.query })
    );
  }, [found, t]);

  useHitMarks(found, so, current, data, marksLayerRef);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const typing =
        event.target instanceof Element &&
        event.target.closest("input, textarea, select, [contenteditable]");
      const slash =
        event.key === "/" && !event.ctrlKey && !event.metaKey && !event.altKey;
      const k =
        event.key.toLowerCase() === "k" && (event.metaKey || event.ctrlKey);
      if (typing || (!slash && !k) || !contents) return;
      event.preventDefault();
      focusField(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [contents, focusField]);

  useEffect(() => {
    if (!resultsOpen) return;
    const onLeave = (event: Event) => {
      const to = event.target as Node;
      if (
        !searchRef.current?.contains(to) &&
        !document.getElementById(resultsId)?.contains(to)
      )
        setResultsOpen(false);
    };
    // Caught on the way down, before the Scans take Esc as ending the focus on an article.
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      event.preventDefault();
      setResultsOpen(false);
      focusField(true);
    };
    document.addEventListener("pointerdown", onLeave);
    document.addEventListener("focusin", onLeave);
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("pointerdown", onLeave);
      document.removeEventListener("focusin", onLeave);
      document.removeEventListener("keydown", onKey, true);
    };
  }, [resultsOpen, resultsId, focusField]);

  // ---- The text keeps its place as its width changes ----

  const keptRef = useRef<{ article: Element; share: number } | null>(null);
  const textWidthRef = useRef(0);
  const readingLine = () => textRef.current!.getBoundingClientRect().top + 20;
  const rememberText = () => {
    const scroller = textRef.current!;
    // Text that has just reflowed may scroll before its place is restored.
    if (scroller.clientWidth !== textWidthRef.current) return;
    const line = readingLine();
    const article = Array.from(scroller.querySelectorAll("article")).find(
      (a) => a.getBoundingClientRect().bottom > line
    );
    if (!article) return;
    const { top, height } = article.getBoundingClientRect();
    keptRef.current =
      top < line ? { article, share: (line - top) / height } : null;
  };
  // Watched rather than done with each change: full screen resizes the window
  // in its own time, before or after the card is drawn anew.
  useEffect(() => {
    const scroller = textRef.current!;
    const sized = new ResizeObserver(() => {
      if (scroller.clientWidth === textWidthRef.current) return;
      textWidthRef.current = scroller.clientWidth;
      const place = keptRef.current;
      if (!place?.article.isConnected) return;
      const { top, height } = place.article.getBoundingClientRect();
      scroller.scrollTop += top + place.share * height - readingLine();
    });
    sized.observe(scroller);
    return () => sized.disconnect();
  }, []);

  const resize = (to: number) => {
    const min = thumbnails
      ? Math.max(SPLIT.min, (SCANS_MIN / panesRef.current!.clientWidth) * 100)
      : SPLIT.min;
    setSplit(Math.min(SPLIT.max, Math.max(min, to)));
  };

  const statusOf = (hasFailed: boolean) =>
    hasFailed ? (
      <p className={statusClass} role="alert">
        {t("loadFailed")}{" "}
        <button type="button" onClick={retry}>
          {t("retry")}
        </button>
      </p>
    ) : (
      <p className={statusClass} role="status">
        {t("loading")}
      </p>
    );
  const status = statusOf(failed);

  const issueText = (each: IssueContents) =>
    t("issueDate", {
      so: each.so,
      date: formatIssueDate(each.date, locale),
    });
  const goToPage = useCallback((n: number) => setJump({ page: n }), []);
  const zoomControls = <ZoomControls zoom={zoom} onZoom={setZoom} />;
  const pageField = (
    <PageField page={page} total={data?.pages.length ?? 0} onPage={goToPage} />
  );
  const showArticles = (
    <ShowArticles showAll={showAll} onShowAll={setShowAll} />
  );

  return (
    // Keeps the card's place in the page while the card itself fills the screen.
    <div
      ref={rootRef}
      className="mx-auto mt-6 h-[calc(100dvh_-_var(--ngc-nav,0px))] min-h-80 max-w-[1240px] scroll-mt-[var(--ngc-nav,0px)]"
    >
      {/* Filled, it covers the site's nav bar and "back to top" button (z-50); its pop-ups are at z-60. */}
      <div
        ref={cardRef}
        className={cn(
          "flex flex-col overflow-clip bg-white font-halyard text-base text-[#191919] [&_:focus-visible]:outline [&_:focus-visible]:outline-2 [&_:focus-visible]:outline-offset-2 [&_:focus-visible]:outline-[#85590f]",
          full
            ? "fixed inset-0 z-[55]"
            : "relative h-full rounded-lg border border-[#dfdfdf]"
        )}
      >
        <style>{hitStyles}</style>
        <p className="sr-only" role="status" aria-live="polite">
          {announcement}
        </p>
        <div className="relative flex shrink-0 items-center gap-2 border-b border-[#dfdfdf] p-2 md:p-3 lg:gap-4">
          <div className="shrink-0 max-md:hidden">
            <LayoutToggle
              thumbnails={thumbnails}
              onThumbnails={setThumbnailsAsked}
            />
          </div>
          <div className={ruleClass} />
          {/* A phone has neither, but a filled window narrowed to a phone's width still needs the way out. */}
          <div
            className={cn(
              "flex shrink-0 items-center gap-1",
              !full && "max-md:hidden"
            )}
          >
            <FullScreenButton full={full} onToggle={toggleFull} />
            <div className="max-md:hidden">{showArticles}</div>
          </div>
          <div className={ruleClass} />
          <div className="flex min-w-0 items-center gap-1">
            <IconButton
              label={t("previousIssue")}
              className={issueArrowClass}
              disabled={!previous}
              onClick={() => previous && openIssue(previous.so)}
            >
              <ChevronLeft className="size-4" aria-hidden />
            </IconButton>
            <PickMenu
              label={t("chooseIssue")}
              value={so}
              options={(contents ?? []).map((each) => ({
                value: each.so,
                text: issueText(each),
              }))}
              disabled={!contents}
              className="px-2 lg:px-3"
              onPick={openIssue}
            >
              {issue ? issueText(issue) : "…"}
            </PickMenu>
            <IconButton
              label={t("nextIssue")}
              className={issueArrowClass}
              disabled={!next}
              onClick={() => next && openIssue(next.so)}
            >
              <ChevronRight className="size-4" aria-hidden />
            </IconButton>
          </div>
          <div className={ruleClass} />
          <div className="flex shrink-0 items-center gap-2 max-md:hidden lg:gap-4">
            {zoomControls}
            <div className={ruleClass} />
            {pageField}
          </div>
          <div className={ruleClass} />
          <SearchField
            rootRef={searchRef}
            inputRef={fieldRef}
            value={query}
            panelId={resultsId}
            panelOpen={resultsOpen}
            disabled={!contents}
            stale={stale}
            step={step}
            hitCount={found ? found.hitCount : null}
            unfolded={unfolded}
            onUnfold={(open) => {
              setUnfolded(open);
              if (!open) setResultsOpen(false);
            }}
            onChange={(value) => {
              if (value) setQuery(value);
              else clearSearch();
            }}
            onFocus={() => {
              loadLibrary();
              if (run && !quietFocusRef.current) setResultsOpen(true);
            }}
            onSubmit={submit}
            onStep={stepBy}
            onClear={() => {
              clearSearch();
              focusField(true);
            }}
            onDown={() =>
              document
                .getElementById(resultsId)
                ?.querySelector<HTMLElement>("[data-row]")
                ?.focus()
            }
          />
        </div>

        {/* A phone shows one side at a time. */}
        <div
          ref={panesRef}
          className="relative min-h-0 flex-1 md:grid md:grid-cols-[minmax(0,1fr)_1px_var(--panel)] md:grid-rows-[minmax(0,1fr)]"
          style={
            {
              "--panel": thumbnails
                ? `min(${100 - split}%, calc(100% - ${SCANS_MIN}px))`
                : `${100 - split}%`,
            } as CSSProperties
          }
        >
          {resultsOpen && contents && run && (
            <SearchResults
              id={resultsId}
              issues={contents}
              found={found}
              query={run.query}
              loaded={libraryCount}
              failed={libraryFailed && !libraryReady}
              onRetry={loadLibrary}
              onPick={pickResult}
              onLeave={() => focusField(true)}
            />
          )}
          <div
            className={cn(
              "min-w-0 max-md:h-full",
              pane === "panel" && "max-md:hidden"
            )}
          >
            {issue && data ? (
              <ScanPane
                so={issue.so}
                locale={locale}
                pages={data.pages}
                items={data.items}
                activeId={activeId}
                jump={jump}
                zoom={zoom}
                page={page}
                showAll={showAll}
                thumbnails={thumbnails}
                controls={
                  <>
                    {showArticles}
                    {zoomControls}
                    {pageField}
                  </>
                }
                onPage={setPage}
                onGoToPage={goToPage}
                onRead={read}
              />
            ) : (
              status
            )}
          </div>
          {/* Its grip lies over the panel's own margin, clear of the Scans' scrollbar. */}
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label={t("resize")}
            aria-valuenow={Math.round(split)}
            aria-valuemin={SPLIT.min}
            aria-valuemax={SPLIT.max}
            tabIndex={0}
            title={t("resizeHint")}
            className="relative z-10 cursor-col-resize touch-none bg-[#dfdfdf] before:absolute before:inset-y-0 before:-left-px before:w-2.5 before:content-[''] after:absolute after:inset-y-0 after:-left-px after:w-[3px] after:content-[''] hover:after:bg-[#85590f] active:after:bg-[#85590f] max-md:hidden"
            onPointerDown={(event) => {
              event.preventDefault();
              event.currentTarget.focus();
              event.currentTarget.setPointerCapture(event.pointerId);
            }}
            onPointerMove={(event) => {
              if (!event.currentTarget.hasPointerCapture(event.pointerId))
                return;
              const { left, width } = panesRef.current!.getBoundingClientRect();
              resize(((event.clientX - left) / width) * 100);
            }}
            onDoubleClick={() => resize(SPLIT.start)}
            onKeyDown={(event) => {
              if (event.key !== "ArrowLeft" && event.key !== "ArrowRight")
                return;
              event.preventDefault();
              resize(
                split + (event.key === "ArrowLeft" ? -SPLIT.step : SPLIT.step)
              );
            }}
          />
          <Tabs
            value={tab}
            onValueChange={(picked) => setTab(picked as Tab)}
            className={cn(
              "flex min-w-0 flex-col bg-white max-md:absolute max-md:inset-0",
              pane === "scan" && "max-md:invisible"
            )}
          >
            <TabsList className="flex h-12 shrink-0 rounded-none border-b border-[#9f9f9f] bg-transparent p-0 md:h-[70px]">
              {(["contents", "ocr", "details"] as const).map((each) => (
                <TabsTrigger key={each} value={each} className={tabClass}>
                  {t(each)}
                </TabsTrigger>
              ))}
            </TabsList>
            <div className={cn(merriweather.className, "relative flex-1")}>
              <TabsContent
                ref={contentsRef}
                value="contents"
                forceMount
                className={panelClass}
              >
                {issue ? (
                  <Contents
                    issue={issue}
                    activeId={activeId}
                    scrollerRef={contentsRef}
                    onPick={pickFromContents}
                  />
                ) : (
                  status
                )}
              </TabsContent>
              <TabsContent
                ref={textRef}
                value="ocr"
                forceMount
                onScroll={rememberText}
                // The page itself keeps the text's place when it reflows; the browser's anchoring would move it twice.
                className={cn(panelClass, "[overflow-anchor:none]")}
              >
                <div className="relative p-2 max-md:pb-20">
                  {data ? (
                    <TextPane
                      key={so}
                      items={data.items}
                      activeId={activeId}
                      onCopyText={copyText}
                      onCopyLink={copyLink}
                      onPick={pickFromText}
                    />
                  ) : (
                    status
                  )}
                  <div
                    ref={marksLayerRef}
                    className="pointer-events-none absolute inset-0"
                    aria-hidden
                  />
                </div>
              </TabsContent>
              <TabsContent
                ref={detailsRef}
                value="details"
                forceMount
                className={panelClass}
              >
                {issue && details ? (
                  <Details
                    issue={issue}
                    fields={details[issue.so] ?? []}
                    scrollerRef={detailsRef}
                  />
                ) : (
                  statusOf(failed || detailsFailed)
                )}
              </TabsContent>
            </div>
          </Tabs>
        </div>

        {/* Sticks to the window, so it is in reach before the whole card is in view. */}
        <div className="sticky bottom-3 z-10 mx-auto -mt-[3.375rem] mb-3 flex w-64 rounded-lg border border-black/20 bg-white p-0.5 text-sm shadow-[0_10px_25px_-5px_rgb(0_0_0/0.25)] md:hidden">
          {(["panel", "scan"] as const).map((each) => (
            <button
              key={each}
              type="button"
              className="min-h-9 flex-1 rounded-md aria-pressed:bg-[#85590f] aria-pressed:font-semibold aria-pressed:text-white"
              aria-pressed={pane === each}
              onClick={() => setPane(each)}
            >
              {t(each)}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

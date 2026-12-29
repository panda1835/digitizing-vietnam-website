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
import { useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight, List, X } from "lucide-react";
import { toast } from "sonner";

import { cn } from "@/lib/utils";
import {
  fetchContents,
  fetchIssue,
  findIssue,
  placeFrom,
  queryFor,
  type IssueContents,
  type IssueData,
} from "../_data/issues";
import { plainText } from "../_data/itemText";
import {
  search,
  stepFrom,
  type Search,
  type SearchResult,
} from "../_data/search";
import Contents from "./Contents";
import { sans, serif } from "./fonts";
import { hitRanges } from "./hitRanges";
import SearchField from "./SearchField";
import SearchResults from "./SearchResults";
import ScanPane, { type ScanJump } from "./ScanPane";
import TextPane, { articleId } from "./TextPane";
import { hitStyles, useHitMarks } from "./useHitMarks";
import { useIssueName } from "./useIssueName";

type Pane = "text" | "scan";
type Panel = "contents" | "search";

/**
 * A place the reader asked for; a new object each time, so that the same
 * place can be asked for twice. `land` puts the text at the current Hit
 * rather than the article's top.
 */
type Target = {
  /** The Issue as a link names it; null for the first. */
  so: string | null;
  id: string | null;
  move: "both" | "text" | "scan";
  land?: boolean;
};

/** A search the reader has run, and the Issue open when they ran it. */
type Run = { query: string; key: string };

const SPLIT = { start: 42, min: 20, max: 75, step: 2 };

const targetFrom = (params: Parameters<typeof placeFrom>[0]): Target => ({
  ...placeFrom(params),
  move: "both",
});

/** The current Hit's place on the page, if it is in the article `id`. */
function currentHitRange(
  found: Search | null,
  current: Search["steps"][number] | null,
  id: string
) {
  if (!found || !current || current.id !== id) return null;
  const result = found.groups
    .find((group) => group.key === current.key)
    ?.results.find(({ item }) => item.id === id);
  return result ? hitRanges(result)[current.hit] : null;
}

/** Scrolls a Hit to a third of the way down the space below the sticky bars. */
function landOn(hit: Range, bar: HTMLElement) {
  const top =
    (document.querySelector("header")?.offsetHeight ?? 0) + bar.offsetHeight;
  window.scrollBy({
    top: hit.getBoundingClientRect().top - top - (window.innerHeight - top) / 3,
    behavior: "instant",
  });
}

const isPhone = () => window.matchMedia("(max-width: 767px)").matches;

const navButtonClass =
  "grid size-11 place-items-center rounded-lg border border-[#d9d9d9] bg-white enabled:hover:border-[#85590f] enabled:hover:text-[#85590f] disabled:border-black/15 disabled:text-[#b3b3b3]";
const statusClass =
  "p-6 text-[#595959] [&_button]:text-[#85590f] [&_button]:underline";

export default function Reader() {
  const t = useTranslations("DuHocBaoReader");
  const name = useIssueName();
  const params = useSearchParams();

  const [contents, setContents] = useState<IssueContents[] | null>(null);
  const [loaded, setLoaded] = useState<{ key: string; data: IssueData } | null>(
    null
  );
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [target, setTarget] = useState<Target>(() => targetFrom(params));
  const [activeId, setActiveId] = useState<string | null>(null);
  const [pane, setPane] = useState<Pane>("text");
  const [jump, setJump] = useState<ScanJump | null>(null);
  const [panel, setPanel] = useState<Panel | null>(null);
  const [split, setSplit] = useState(SPLIT.start);
  const [query, setQuery] = useState("");
  const [run, setRun] = useState<Run | null>(null);
  const [step, setStep] = useState(-1);
  const [unfolded, setUnfolded] = useState(false);
  const [library, setLibrary] = useState<Record<string, IssueData>>({});
  const [libraryFailed, setLibraryFailed] = useState(false);
  const [announcement, setAnnouncement] = useState("");

  const rootRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const contentsButtonRef = useRef<HTMLButtonElement>(null);
  const panesRef = useRef<HTMLDivElement>(null);
  const separatorRef = useRef<HTMLDivElement>(null);
  const handledRef = useRef<Target | null>(null);
  const lastKeyRef = useRef<string | null>(null);
  const textPlaceRef = useRef(0);
  const restoringRef = useRef(false);
  const fieldRef = useRef<HTMLInputElement>(null);
  const quietFocusRef = useRef(false);
  const marksLayerRef = useRef<HTMLDivElement>(null);
  const resultsId = useId();

  const issue = contents ? findIssue(contents, target.so) : undefined;
  const key = issue?.key ?? "";
  const data = loaded && loaded.key === issue?.key ? loaded.data : null;
  const at = contents && issue ? contents.indexOf(issue) : -1;
  const previous = at > 0 ? contents![at - 1] : null;
  const next = at >= 0 ? contents![at + 1] ?? null : null;

  const neighbours = useMemo(
    () => [next, previous].flatMap((each) => (each ? [each.key] : [])),
    [next, previous]
  );

  const libraryCount = contents
    ? contents.filter((each) => library[each.key]).length
    : 0;
  const libraryReady = !!contents && libraryCount === contents.length;
  const found: Search | null = useMemo(
    () =>
      run && contents && libraryReady
        ? search(
            contents.map((each) => ({
              key: each.key,
              items: library[each.key].items,
            })),
            run.query,
            run.key
          )
        : null,
    [run, contents, libraryReady, library]
  );
  const current = found && step >= 0 ? found.steps[step] ?? null : null;
  const stale = run !== null && query.trim() !== run.query;

  // ---- The site's frame: the nav bar's height, and the width inside a scrollbar ----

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
    const html = document.documentElement;
    const measure = () => {
      html.style.setProperty("--dhb-nav", `${header?.offsetHeight ?? 0}px`);
      html.style.setProperty("--dhb-width", `${html.clientWidth}px`);
    };
    measure();
    const sized = new ResizeObserver(measure);
    sized.observe(html);
    if (header) sized.observe(header);
    return () => {
      sized.disconnect();
      html.style.removeProperty("--dhb-nav");
      html.style.removeProperty("--dhb-width");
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
    if (!key) return;
    let dead = false;
    fetchIssue(key)
      .then((loadedData) => {
        if (!dead) setLoaded({ key, data: loadedData });
      })
      .catch(() => !dead && setFailed(true));
    return () => {
      dead = true;
    };
  }, [key, attempt]);

  const retry = useCallback(() => {
    setFailed(false);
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
      setPane("text");
      setTarget(targetFrom(new URLSearchParams(window.location.search)));
    };
    window.addEventListener("popstate", onPop);
    return () => {
      window.history.scrollRestoration = before;
      window.removeEventListener("popstate", onPop);
    };
  }, [retry]);

  const go = useCallback(
    (
      { key: to, ...next }: Omit<Target, "so"> & { key: string },
      history: "push" | "replace"
    ) => {
      const query = queryFor(to, next.id);
      if (query !== window.location.search)
        window.history[history === "push" ? "pushState" : "replaceState"](
          null,
          "",
          query
        );
      retry();
      setTarget({ ...next, ...placeFrom(new URLSearchParams(query)) });
    },
    [retry]
  );

  useLayoutEffect(() => {
    if (!contents || handledRef.current === target) return;

    if (!issue) {
      toast.error(t("issueNotFound"), { id: "dhb-missing" });
      go({ key: contents[0].key, id: null, move: "both" }, "replace");
      return;
    }
    if (!data) return;
    handledRef.current = target;

    const item = data.items.find(({ id }) => id === target.id);
    if (target.id !== null && !item) {
      toast.error(t("itemNotFound"), { id: "dhb-missing" });
      window.history.replaceState(null, "", queryFor(issue.key, null));
    }
    setActiveId(item?.id ?? null);

    const article = item && document.getElementById(articleId(item.id));
    if (article) {
      // A pick from the text leaves the text where the reader is.
      if (target.move !== "scan") {
        const hit = target.land
          ? currentHitRange(found, current, item.id)
          : null;
        const place = () => {
          if (hit) landOn(hit, barRef.current!);
          else article.scrollIntoView({ block: "start", behavior: "instant" });
        };
        place();
        // Stepping from the search field keeps the field, so Enter goes on stepping.
        if (!(target.land && barRef.current!.contains(document.activeElement)))
          article.focus({ preventScroll: true });
        // Text set in a font still on its way reflows when the font arrives.
        const at = window.scrollY;
        document.fonts.ready.then(() => {
          if (handledRef.current === target && window.scrollY === at) place();
        });
      }
    } else if (
      rootRef.current!.getBoundingClientRect().top <
      (document.querySelector("header")?.offsetHeight ?? 0)
    )
      rootRef.current!.scrollIntoView({ block: "start", behavior: "instant" });
    if (target.move !== "text") {
      const region = item?.regions[0] ?? null;
      // An Item code couldn't place leaves the Scans alone, unless its Issue has just opened.
      const opened = lastKeyRef.current !== issue.key;
      if (region || !item || opened) setJump({ region });
      else if (target.move === "scan")
        toast(t("noRegions"), { id: "dhb-no-regions" });
    }
    // A place kept in another Issue's text means nothing in this one.
    if (lastKeyRef.current !== issue.key) textPlaceRef.current = 0;
    lastKeyRef.current = issue.key;
  }, [contents, data, issue, target, t, go, found, current]);

  const read = useCallback(
    (id: string) => {
      setPane("text");
      go({ key, id, move: "text" }, "replace");
    },
    [go, key]
  );
  const pickFromText = useCallback(
    (id: string) => go({ key, id, move: "scan" }, "replace"),
    [go, key]
  );
  const openVersion = useCallback(
    (from: string, to: string) => {
      // The reader may have scrolled here, and Back must return to this Item.
      window.history.replaceState(null, "", queryFor(key, from));
      go({ key, id: to, move: "both" }, "push");
    },
    [go, key]
  );
  const linkTo = useCallback(
    (id: string) => {
      const { origin, pathname } = window.location;
      return `${origin}${pathname}${queryFor(key, id)}`;
    },
    [key]
  );
  const copyLink = useCallback(
    async (id: string) => {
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
  const copyText = useCallback(
    async (id: string) => {
      const item = items?.find((each) => each.id === id);
      if (!item || !issue) return;
      try {
        await navigator.clipboard.writeText(
          `${plainText(item.markdown)}\n\n${name.cite(issue)}\n${linkTo(id)}`
        );
        toast.success(t("textCopied"));
      } catch {
        toast.error(t("copyTextFailed"));
      }
    },
    [items, issue, t, name, linkTo]
  );

  // ---- A phone's panes: hiding the text loses the window's place in it ----

  const switchTo = (next: Pane) => {
    if (next === pane) return;
    if (next === "scan") textPlaceRef.current = window.scrollY;
    setPane(next);
    if (next === "text") restoringRef.current = true;
  };
  useLayoutEffect(() => {
    if (!isPhone()) return;
    if (pane === "scan")
      rootRef.current!.scrollIntoView({ block: "start", behavior: "instant" });
    else if (restoringRef.current)
      window.scrollTo({ top: textPlaceRef.current, behavior: "instant" });
    restoringRef.current = false;
  }, [pane]);

  // ---- Search: the field, the panel it shares with the Mục lục, and stepping ----

  const focusField = useCallback((quietly: boolean) => {
    quietFocusRef.current = quietly;
    flushSync(() => setUnfolded(true));
    fieldRef.current?.focus();
    quietFocusRef.current = false;
  }, []);

  const loadLibrary = useCallback(() => {
    if (!contents) return;
    setLibraryFailed(false);
    for (const { key: each } of contents)
      fetchIssue(each)
        .then((loadedData) =>
          setLibrary((all) =>
            all[each] ? all : { ...all, [each]: loadedData }
          )
        )
        .catch(() => setLibraryFailed(true));
  }, [contents]);

  const closeResults = () => setPanel((was) => (was === "search" ? null : was));

  const clearSearch = () => {
    setQuery("");
    setRun(null);
    setStep(-1);
    setAnnouncement("");
    closeResults();
  };

  const goToStep = (n: number, history: "push" | "replace") => {
    const to = found?.steps[n];
    if (!found || !to) return;
    setStep(n);
    setPane("text");
    setAnnouncement(t("stepStatus", { n: n + 1, total: found.hitCount }));
    const sameArticle = to.key === key && to.id === activeId;
    go(
      {
        key: to.key,
        id: to.id,
        move: sameArticle ? "text" : "both",
        land: true,
      },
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
    closeResults();
    goToStep(n, "replace");
  };

  const submit = (back: boolean) => {
    const asked = query.trim();
    if (!asked) return clearSearch();
    if (run && asked === run.query) {
      if (found) stepBy(back ? -1 : 1);
      else setPanel("search");
      return;
    }
    setRun({ query: asked, key });
    setStep(-1);
    setPanel("search");
    loadLibrary();
  };

  const pickResult = (result: SearchResult) => {
    setPanel(null);
    goToStep(
      found?.steps.findIndex(
        (each) => each.key === result.key && each.id === result.item.id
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

  useHitMarks(found, key, current, data, marksLayerRef);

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
    if (!panel) return;
    const onPointer = (event: PointerEvent) => {
      if (!barRef.current?.contains(event.target as Node)) setPanel(null);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setPanel(null);
      if (panel === "contents") contentsButtonRef.current?.focus();
      else focusField(true);
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [panel, focusField]);

  // ---- The draggable line: the text keeps its place as it reflows ----

  const keptRef = useRef<{ article: Element; share: number } | null>(null);
  const readingLine = () =>
    separatorRef.current!.getBoundingClientRect().top + 20;
  const resize = (to: number) => {
    const line = readingLine();
    const article = Array.from(
      panesRef.current!.querySelectorAll("article")
    ).find((a) => a.getBoundingClientRect().bottom > line);
    if (article) {
      const { top, height } = article.getBoundingClientRect();
      keptRef.current =
        top < line ? { article, share: (line - top) / height } : null;
    }
    setSplit(Math.min(SPLIT.max, Math.max(SPLIT.min, to)));
  };
  useLayoutEffect(() => {
    const place = keptRef.current;
    keptRef.current = null;
    if (!place) return;
    const { top, height } = place.article.getBoundingClientRect();
    window.scrollBy({
      top: top + place.share * height - readingLine(),
      behavior: "instant",
    });
  }, [split]);

  const status = failed ? (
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

  return (
    // Edge to edge, out of the site's max-w-7xl column; --dhb-nav and --dhb-width are measured above.
    <div
      ref={rootRef}
      className="relative ml-[calc(50%_-_var(--dhb-width,100vw)_/_2)] mt-6 w-[var(--dhb-width,100vw)] scroll-mt-[var(--dhb-nav,0px)] bg-white text-branding-black [--stuck:calc(var(--dhb-nav,0px)_+_3.5rem)] [&_:focus-visible]:outline [&_:focus-visible]:outline-2 [&_:focus-visible]:outline-offset-2 [&_:focus-visible]:outline-[#85590f]"
      style={sans}
    >
      <style>{hitStyles}</style>
      <p className="sr-only" role="status" aria-live="polite">
        {announcement}
      </p>
      <div
        ref={barRef}
        className="sticky top-[var(--dhb-nav,0px)] z-40 border-y border-black/15 bg-branding-white"
      >
        <div className="relative flex h-[calc(3.5rem_-_2px)] items-center gap-2 px-4 md:gap-4 md:px-8">
          <button
            ref={contentsButtonRef}
            type="button"
            className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-[#d9d9d9] bg-white px-4 text-[0.9375rem] hover:border-[#85590f] hover:text-[#85590f] aria-expanded:border-[#85590f] aria-expanded:text-[#85590f]"
            aria-expanded={panel === "contents"}
            disabled={!contents}
            onClick={() => setPanel(panel === "contents" ? null : "contents")}
          >
            {panel === "contents" ? (
              <X className="h-4 w-4" aria-hidden />
            ) : (
              <List className="h-4 w-4" aria-hidden />
            )}
            {t("contents")}
          </button>
          <SearchField
            inputRef={fieldRef}
            value={query}
            panelId={resultsId}
            panelOpen={panel === "search"}
            disabled={!contents}
            stale={stale}
            step={step}
            hitCount={found ? found.hitCount : null}
            unfolded={unfolded}
            onUnfold={setUnfolded}
            onChange={(value) => {
              if (value) setQuery(value);
              else clearSearch();
            }}
            onFocus={() => {
              loadLibrary();
              if (run && !quietFocusRef.current) setPanel("search");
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
          <p
            className="min-w-0 flex-1 text-lg max-md:text-sm max-md:leading-tight md:truncate"
            style={serif}
          >
            {issue && (
              <>
                <span className="md:hidden">{name.short(issue)}</span>
                <span className="max-md:hidden">{name.full(issue)}</span>
              </>
            )}
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              className={navButtonClass}
              aria-label={t("previousIssue")}
              title={t("previousIssue")}
              disabled={!previous}
              onClick={() =>
                previous &&
                go({ key: previous.key, id: null, move: "both" }, "push")
              }
            >
              <ChevronLeft className="h-5 w-5" aria-hidden />
            </button>
            <button
              type="button"
              className={navButtonClass}
              aria-label={t("nextIssue")}
              title={t("nextIssue")}
              disabled={!next}
              onClick={() =>
                next && go({ key: next.key, id: null, move: "both" }, "push")
              }
            >
              <ChevronRight className="h-5 w-5" aria-hidden />
            </button>
          </div>
        </div>
        {panel === "search" && contents && run && (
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
        {panel === "contents" && contents && (
          <Contents
            issues={contents}
            issueKey={key}
            activeId={activeId}
            onPickIssue={(picked) =>
              go({ key: picked, id: null, move: "both" }, "push")
            }
            onPickItem={(id) => {
              setPanel(null);
              setPane("text");
              go({ key, id, move: "both" }, "push");
            }}
          />
        )}
      </div>

      {/* A phone shows one pane at a time. */}
      <div
        ref={panesRef}
        className="md:grid md:grid-cols-[var(--split)_0.75rem_minmax(0,1fr)]"
        style={{ "--split": `${split}%` } as CSSProperties}
      >
        <div
          className={cn(
            "relative min-h-[calc(100dvh_-_var(--stuck))] min-w-0 px-2 pb-24 md:px-6",
            pane === "scan" && "max-md:hidden"
          )}
          style={serif}
        >
          {data ? (
            <TextPane
              key={key}
              items={data.items}
              missingPages={data.missing_pages}
              activeId={activeId}
              onCopyText={copyText}
              onCopyLink={copyLink}
              onPick={pickFromText}
              onOpenVersion={openVersion}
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
        <div
          ref={separatorRef}
          role="separator"
          aria-orientation="vertical"
          aria-label={t("resize")}
          aria-valuenow={Math.round(split)}
          aria-valuemin={SPLIT.min}
          aria-valuemax={SPLIT.max}
          tabIndex={0}
          title={t("resizeHint")}
          className="sticky top-[var(--stuck)] z-10 hidden h-[calc(100dvh_-_var(--stuck))] cursor-col-resize touch-none place-items-center border-x border-black/15 bg-branding-gray before:h-12 before:w-1 before:rounded-2xl before:bg-[#767676] before:content-[''] hover:bg-[#f4e7cf] active:bg-[#f4e7cf] md:grid"
          onPointerDown={(event) => {
            event.preventDefault();
            event.currentTarget.focus();
            event.currentTarget.setPointerCapture(event.pointerId);
          }}
          onPointerMove={(event) => {
            if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
            const { left, width } = panesRef.current!.getBoundingClientRect();
            resize(((event.clientX - left) / width) * 100);
          }}
          onDoubleClick={() => resize(SPLIT.start)}
          onKeyDown={(event) => {
            if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
            event.preventDefault();
            resize(
              split + (event.key === "ArrowLeft" ? -SPLIT.step : SPLIT.step)
            );
          }}
        />
        <div
          className={cn(
            "sticky top-[var(--stuck)] h-[calc(100dvh_-_var(--stuck))]",
            pane === "text" && "max-md:hidden"
          )}
        >
          {!data && <div className="md:hidden">{status}</div>}
          {issue && data && (
            <ScanPane
              key={issue.key}
              issueKey={issue.key}
              neighbours={neighbours}
              pages={data.pages}
              notes={data.page_notes}
              items={data.items}
              activeId={activeId}
              jump={jump}
              onRead={read}
            />
          )}
        </div>
      </div>

      <div className="sticky bottom-4 z-30 mx-auto flex w-56 rounded-lg border border-black/20 bg-white p-0.5 text-sm shadow-[0_10px_25px_-5px_rgb(0_0_0/0.25)] md:hidden">
        {(["text", "scan"] as const).map((each) => (
          <button
            key={each}
            type="button"
            className="min-h-9 flex-1 rounded-md aria-pressed:bg-[#85590f] aria-pressed:font-semibold aria-pressed:text-white"
            aria-pressed={pane === each}
            onClick={() => switchTo(each)}
          >
            {t(each)}
          </button>
        ))}
      </div>
    </div>
  );
}

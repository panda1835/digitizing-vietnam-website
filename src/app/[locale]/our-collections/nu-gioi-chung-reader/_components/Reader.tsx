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
import { ChevronLeft, ChevronRight, List, X } from "lucide-react";
import { toast } from "sonner";

import { merriweather } from "@/fonts/merriweather";
import { cn } from "@/lib/utils";
import {
  fetchContents,
  fetchIssue,
  formatIssueDate,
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
import { hitRanges } from "./hitRanges";
import SearchField from "./SearchField";
import SearchResults from "./SearchResults";
import ScanPane, { type ScanJump } from "./ScanPane";
import TextPane, { articleId } from "./TextPane";
import { hitStyles, useHitMarks } from "./useHitMarks";

type Pane = "text" | "scan";
type Panel = "contents" | "search";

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
const SPLIT = { start: 42, min: 20, max: 75, step: 2 };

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
  const t = useTranslations("NuGioiChungReader");
  const locale = useLocale();
  const params = useSearchParams();

  const [contents, setContents] = useState<IssueContents[] | null>(null);
  const [loaded, setLoaded] = useState<{ so: number; data: IssueData } | null>(
    null
  );
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [target, setTarget] = useState<Target>(() => targetFrom(params));
  const [activeId, setActiveId] = useState<number | null>(null);
  const [pane, setPane] = useState<Pane>("text");
  const [jump, setJump] = useState<ScanJump | null>(null);
  const [panel, setPanel] = useState<Panel | null>(null);
  const [split, setSplit] = useState(SPLIT.start);
  const [query, setQuery] = useState("");
  const [run, setRun] = useState<Run | null>(null);
  const [step, setStep] = useState(-1);
  const [unfolded, setUnfolded] = useState(false);
  const [library, setLibrary] = useState<Record<number, IssueData>>({});
  const [libraryFailed, setLibraryFailed] = useState(false);
  const [announcement, setAnnouncement] = useState("");

  const rootRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const contentsButtonRef = useRef<HTMLButtonElement>(null);
  const panesRef = useRef<HTMLDivElement>(null);
  const separatorRef = useRef<HTMLDivElement>(null);
  const handledRef = useRef<Target | null>(null);
  const lastSoRef = useRef<number | null>(null);
  const textPlaceRef = useRef(0);
  const restoringRef = useRef(false);
  const fieldRef = useRef<HTMLInputElement>(null);
  const quietFocusRef = useRef(false);
  const marksLayerRef = useRef<HTMLDivElement>(null);
  const resultsId = useId();

  const issue = contents?.find(({ so }) => so === target.so);
  const data = loaded && loaded.so === issue?.so ? loaded.data : null;
  const so = issue?.so ?? FIRST_ISSUE;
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
      html.style.setProperty("--ngc-nav", `${header?.offsetHeight ?? 0}px`);
      html.style.setProperty("--ngc-width", `${html.clientWidth}px`);
    };
    measure();
    const sized = new ResizeObserver(measure);
    sized.observe(html);
    if (header) sized.observe(header);
    return () => {
      sized.disconnect();
      html.style.removeProperty("--ngc-nav");
      html.style.removeProperty("--ngc-width");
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
    (next: Target, history: "push" | "replace") => {
      const query = queryFor(next.so, next.id);
      if (query !== window.location.search)
        window.history[history === "push" ? "pushState" : "replaceState"](
          null,
          "",
          query
        );
      retry();
      setTarget(next);
    },
    [retry]
  );

  useLayoutEffect(() => {
    if (!contents || handledRef.current === target) return;

    if (!issue) {
      toast.error(t("issueNotFound"), { id: "ngc-missing" });
      go({ so: FIRST_ISSUE, id: null, move: "both" }, "replace");
      return;
    }
    if (!data) return;
    handledRef.current = target;

    const item = data.items.find(({ id }) => id === target.id);
    if (target.id !== null && !item) {
      toast.error(t("itemNotFound"), { id: "ngc-missing" });
      window.history.replaceState(null, "", queryFor(target.so, null));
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
      const opened = lastSoRef.current !== target.so;
      if (region || !item || opened) setJump({ region });
      else if (target.move === "scan")
        toast(t("noRegions"), { id: "ngc-no-regions" });
    }
    // A place kept in another Issue's text means nothing in this one.
    if (lastSoRef.current !== target.so) textPlaceRef.current = 0;
    lastSoRef.current = target.so;
  }, [contents, data, issue, target, t, go, found, current]);

  const read = useCallback(
    (id: number) => {
      setPane("text");
      go({ so, id, move: "text" }, "replace");
    },
    [go, so]
  );
  const pickFromText = useCallback(
    (id: number) => go({ so, id, move: "scan" }, "replace"),
    [go, so]
  );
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
    for (const { so: each, key } of contents)
      fetchIssue(key)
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
    setRun({ query: asked, so });
    setStep(-1);
    setPanel("search");
    loadLibrary();
  };

  const pickResult = (result: SearchResult) => {
    setPanel(null);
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
    // Edge to edge, out of the site's max-w-7xl column; --ngc-nav and --ngc-width are measured above.
    <div
      ref={rootRef}
      className="relative ml-[calc(50%_-_var(--ngc-width,100vw)_/_2)] mt-6 w-[var(--ngc-width,100vw)] scroll-mt-[var(--ngc-nav,0px)] bg-white text-branding-black [--stuck:calc(var(--ngc-nav,0px)_+_3.5rem)] [&_:focus-visible]:outline [&_:focus-visible]:outline-2 [&_:focus-visible]:outline-offset-2 [&_:focus-visible]:outline-[#85590f]"
    >
      <style>{hitStyles}</style>
      <p className="sr-only" role="status" aria-live="polite">
        {announcement}
      </p>
      <div
        ref={barRef}
        className="sticky top-[var(--ngc-nav,0px)] z-40 border-y border-black/15 bg-branding-white"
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
            className={`${merriweather.className} min-w-0 flex-1 truncate text-lg`}
          >
            {issue &&
              t("issueDate", {
                so: issue.so,
                date: formatIssueDate(issue.date, locale),
              })}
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
                go({ so: previous.so, id: null, move: "both" }, "push")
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
                next && go({ so: next.so, id: null, move: "both" }, "push")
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
            so={so}
            activeId={activeId}
            onPickIssue={(picked) =>
              go({ so: picked, id: null, move: "both" }, "push")
            }
            onPickItem={(id) => {
              setPanel(null);
              setPane("text");
              go({ so, id, move: "both" }, "push");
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
            merriweather.className,
            "relative min-h-[calc(100dvh_-_var(--stuck))] min-w-0 px-2 pb-24 md:px-6",
            pane === "scan" && "max-md:hidden"
          )}
        >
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
              so={issue.so}
              locale={locale}
              pages={data.pages}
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

"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { useSearchParams } from "next/navigation";
import { useLocale } from "next-intl";
import { ChevronLeft, ChevronRight, List, X } from "lucide-react";
import { toast } from "sonner";

import { merriweather } from "@/fonts/merriweather";
import {
  loadContents,
  loadIssue,
  queryFor,
  type IssueContents,
  type IssueData,
} from "../_data/issues";
import { labelsFor } from "../_data/labels";
import styles from "../reader.module.css";
import Contents from "./Contents";
import ScanPane, { type ScanJump } from "./ScanPane";
import TextPane, { articleId } from "./TextPane";

type Pane = "text" | "scan";

/** A place the reader asked for; a new object each time, so that the same place can be asked for twice. */
type Target = { so: number; id: number | null; move: "both" | Pane };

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

const isPhone = () => window.matchMedia("(max-width: 767px)").matches;

export default function Reader() {
  const locale = useLocale();
  const labels = useMemo(() => labelsFor(locale), [locale]);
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
  const [open, setOpen] = useState(false);
  const [split, setSplit] = useState(SPLIT.start);

  const root = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const contentsButton = useRef<HTMLButtonElement>(null);
  const panes = useRef<HTMLDivElement>(null);
  const separator = useRef<HTMLDivElement>(null);
  const handled = useRef<Target | null>(null);
  const lastSo = useRef<number | null>(null);
  const textPlace = useRef(0);
  const restoring = useRef(false);

  const issue = contents?.find(({ so }) => so === target.so);
  const data = loaded && loaded.so === issue?.so ? loaded.data : null;
  const so = issue?.so ?? FIRST_ISSUE;
  const at = contents && issue ? contents.indexOf(issue) : -1;
  const previous = at > 0 ? contents![at - 1] : null;
  const next = at >= 0 ? contents![at + 1] ?? null : null;

  // ---- The site's frame: the nav bar's height, and the width inside a scrollbar ----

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
    loadContents()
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
    loadIssue(issueKey)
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
    if (!contents || handled.current === target) return;

    if (!issue) {
      toast.error(labels.issueNotFound, { id: "ngc-missing" });
      go({ so: FIRST_ISSUE, id: null, move: "both" }, "replace");
      return;
    }
    if (!data) return;
    handled.current = target;

    const item = data.items.find(({ id }) => id === target.id);
    if (target.id !== null && !item) {
      toast.error(labels.itemNotFound, { id: "ngc-missing" });
      window.history.replaceState(null, "", queryFor(target.so, null));
    }
    setActiveId(item?.id ?? null);

    if (target.move !== "scan") {
      const article = item && document.getElementById(articleId(item.id));
      if (article) {
        article.scrollIntoView({ block: "start", behavior: "instant" });
        article.focus({ preventScroll: true });
        // Text set in a font still on its way reflows when the font arrives.
        const at = window.scrollY;
        document.fonts.ready.then(() => {
          if (handled.current === target && window.scrollY === at)
            article.scrollIntoView({ block: "start", behavior: "instant" });
        });
      } else if (
        root.current!.getBoundingClientRect().top <
        (document.querySelector("header")?.offsetHeight ?? 0)
      )
        root.current!.scrollIntoView({ block: "start", behavior: "instant" });
    }
    if (target.move !== "text") {
      const region = item?.regions[0] ?? null;
      // An Item code couldn't place leaves the Scans alone, unless its Issue has just opened.
      const opened = lastSo.current !== target.so;
      if (region || !item || opened) setJump({ region });
    }
    // A place kept in another Issue's text means nothing in this one.
    if (lastSo.current !== target.so) textPlace.current = 0;
    lastSo.current = target.so;
  }, [contents, data, issue, target, labels, go]);

  const read = useCallback(
    (id: number) => {
      setPane("text");
      go({ so, id, move: "text" }, "replace");
    },
    [go, so]
  );
  const viewScan = useCallback(
    (id: number) => {
      textPlace.current = window.scrollY;
      setPane("scan");
      go({ so, id, move: "scan" }, "replace");
    },
    [go, so]
  );
  const copyLink = useCallback(
    async (id: number) => {
      const { origin, pathname } = window.location;
      try {
        await navigator.clipboard.writeText(
          `${origin}${pathname}${queryFor(so, id)}`
        );
        toast.success(labels.copied);
      } catch {
        toast.error(labels.copyFailed);
      }
    },
    [labels, so]
  );

  // ---- A phone's panes: hiding the text loses the window's place in it ----

  const switchTo = (next: Pane) => {
    if (next === pane) return;
    if (next === "scan") textPlace.current = window.scrollY;
    setPane(next);
    if (next === "text") restoring.current = true;
  };
  useLayoutEffect(() => {
    if (!isPhone()) return;
    if (pane === "scan")
      root.current!.scrollIntoView({ block: "start", behavior: "instant" });
    else if (restoring.current)
      window.scrollTo({ top: textPlace.current, behavior: "instant" });
    restoring.current = false;
  }, [pane]);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!bar.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      contentsButton.current?.focus();
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  // ---- The draggable line: the text keeps its place as it reflows ----

  const kept = useRef<{ article: Element; share: number } | null>(null);
  const readingLine = () => separator.current!.getBoundingClientRect().top + 20;
  const resize = (to: number) => {
    const line = readingLine();
    const article = Array.from(panes.current!.querySelectorAll("article")).find(
      (a) => a.getBoundingClientRect().bottom > line
    );
    if (article) {
      const { top, height } = article.getBoundingClientRect();
      kept.current =
        top < line ? { article, share: (line - top) / height } : null;
    }
    setSplit(Math.min(SPLIT.max, Math.max(SPLIT.min, to)));
  };
  useLayoutEffect(() => {
    const place = kept.current;
    kept.current = null;
    if (!place) return;
    const { top, height } = place.article.getBoundingClientRect();
    window.scrollBy({
      top: top + place.share * height - readingLine(),
      behavior: "instant",
    });
  }, [split]);

  const status = failed ? (
    <p className={styles.status} role="alert">
      {labels.loadFailed}{" "}
      <button type="button" onClick={retry}>
        {labels.retry}
      </button>
    </p>
  ) : (
    <p className={styles.status} role="status">
      {labels.loading}
    </p>
  );

  return (
    <div ref={root} className={styles.reader}>
      <div ref={bar} className={styles.bar}>
        <div className={styles.barRow}>
          <button
            ref={contentsButton}
            type="button"
            className={styles.contentsButton}
            aria-expanded={open}
            disabled={!contents}
            onClick={() => setOpen(!open)}
          >
            {open ? (
              <X className="h-4 w-4" aria-hidden />
            ) : (
              <List className="h-4 w-4" aria-hidden />
            )}
            {labels.contents}
          </button>
          <p className={`${merriweather.className} ${styles.title}`}>
            {issue && labels.issueDate(issue.so, issue.date)}
          </p>
          <div className={styles.issueNav}>
            <button
              type="button"
              aria-label={labels.previousIssue}
              title={labels.previousIssue}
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
              aria-label={labels.nextIssue}
              title={labels.nextIssue}
              disabled={!next}
              onClick={() =>
                next && go({ so: next.so, id: null, move: "both" }, "push")
              }
            >
              <ChevronRight className="h-5 w-5" aria-hidden />
            </button>
          </div>
        </div>
        {open && contents && (
          <Contents
            issues={contents}
            so={so}
            activeId={activeId}
            labels={labels}
            onPickIssue={(picked) =>
              go({ so: picked, id: null, move: "both" }, "push")
            }
            onPickItem={(id) => {
              setOpen(false);
              setPane("text");
              go({ so, id, move: "both" }, "push");
            }}
          />
        )}
      </div>

      <div
        ref={panes}
        className={styles.panes}
        data-pane={pane}
        style={{ "--split": `${split}%` } as CSSProperties}
      >
        <div className={`${merriweather.className} ${styles.text}`}>
          {data ? (
            <TextPane
              key={so}
              items={data.items}
              activeId={activeId}
              labels={labels}
              onViewScan={viewScan}
              onCopyLink={copyLink}
            />
          ) : (
            status
          )}
        </div>
        <div
          ref={separator}
          role="separator"
          aria-orientation="vertical"
          aria-label={labels.resize}
          aria-valuenow={Math.round(split)}
          aria-valuemin={SPLIT.min}
          aria-valuemax={SPLIT.max}
          tabIndex={0}
          title={labels.resizeHint}
          className={styles.separator}
          onPointerDown={(event) => {
            event.preventDefault();
            event.currentTarget.focus();
            event.currentTarget.setPointerCapture(event.pointerId);
          }}
          onPointerMove={(event) => {
            if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
            const { left, width } = panes.current!.getBoundingClientRect();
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
        <div className={styles.scan}>
          {!data && <div className="md:hidden">{status}</div>}
          {issue && data && (
            <ScanPane
              so={issue.so}
              locale={locale}
              pages={data.pages}
              items={data.items}
              activeId={activeId}
              jump={jump}
              labels={labels}
              onRead={read}
            />
          )}
        </div>
      </div>

      <div className={styles.paneSwitch}>
        {(["text", "scan"] as const).map((each) => (
          <button
            key={each}
            type="button"
            aria-pressed={pane === each}
            onClick={() => switchTo(each)}
          >
            {each === "text" ? labels.text : labels.scan}
          </button>
        ))}
      </div>
    </div>
  );
}

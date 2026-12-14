"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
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
import Contents from "./Contents";
import ScanPane, { type ScanJump } from "./ScanPane";
import { plainText } from "./ItemMarkdown";
import TextPane, { articleId } from "./TextPane";

type Pane = "text" | "scan";

/** A place the reader asked for; a new object each time, so that the same place can be asked for twice. */
type Target = { so: number; id: number | null; move: "both" | "text" };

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
  const [open, setOpen] = useState(false);
  const [split, setSplit] = useState(SPLIT.start);

  const rootRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const contentsButtonRef = useRef<HTMLButtonElement>(null);
  const panesRef = useRef<HTMLDivElement>(null);
  const separatorRef = useRef<HTMLDivElement>(null);
  const handledRef = useRef<Target | null>(null);
  const lastSoRef = useRef<number | null>(null);
  const textPlaceRef = useRef(0);
  const restoringRef = useRef(false);

  const issue = contents?.find(({ so }) => so === target.so);
  const data = loaded && loaded.so === issue?.so ? loaded.data : null;
  const so = issue?.so ?? FIRST_ISSUE;
  const at = contents && issue ? contents.indexOf(issue) : -1;
  const previous = at > 0 ? contents![at - 1] : null;
  const next = at >= 0 ? contents![at + 1] ?? null : null;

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
      article.scrollIntoView({ block: "start", behavior: "instant" });
      article.focus({ preventScroll: true });
      // Text set in a font still on its way reflows when the font arrives.
      const at = window.scrollY;
      document.fonts.ready.then(() => {
        if (handledRef.current === target && window.scrollY === at)
          article.scrollIntoView({ block: "start", behavior: "instant" });
      });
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
    }
    // A place kept in another Issue's text means nothing in this one.
    if (lastSoRef.current !== target.so) textPlaceRef.current = 0;
    lastSoRef.current = target.so;
  }, [contents, data, issue, target, t, go]);

  const read = useCallback(
    (id: number) => {
      setPane("text");
      go({ so, id, move: "text" }, "replace");
    },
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

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!barRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      contentsButtonRef.current?.focus();
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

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
      <div
        ref={barRef}
        className="sticky top-[var(--ngc-nav,0px)] z-40 border-y border-black/15 bg-branding-white"
      >
        <div className="flex h-[calc(3.5rem_-_2px)] items-center gap-4 px-4 md:px-8">
          <button
            ref={contentsButtonRef}
            type="button"
            className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-[#d9d9d9] bg-white px-4 text-[0.9375rem] hover:border-[#85590f] hover:text-[#85590f] aria-expanded:border-[#85590f] aria-expanded:text-[#85590f]"
            aria-expanded={open}
            disabled={!contents}
            onClick={() => setOpen(!open)}
          >
            {open ? (
              <X className="h-4 w-4" aria-hidden />
            ) : (
              <List className="h-4 w-4" aria-hidden />
            )}
            {t("contents")}
          </button>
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
        {open && contents && (
          <Contents
            issues={contents}
            so={so}
            activeId={activeId}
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

      {/* A phone shows one pane at a time. */}
      <div
        ref={panesRef}
        className="md:grid md:grid-cols-[var(--split)_0.75rem_minmax(0,1fr)]"
        style={{ "--split": `${split}%` } as CSSProperties}
      >
        <div
          className={cn(
            merriweather.className,
            "min-h-[calc(100dvh_-_var(--stuck))] min-w-0 px-2 pb-24 md:px-6",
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
            />
          ) : (
            status
          )}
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

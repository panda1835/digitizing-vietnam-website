"use client";

import { useState, type KeyboardEvent, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";

import {
  fieldsOf,
  MIN_LENGTH,
  queryWords,
  type Field,
  type Search,
  type SearchResult,
} from "../_data/search";
import { formatIssueDate, type IssueContents } from "../_data/issues";

const PAGE = 100;
const BEFORE = 40;
const AFTER = 90;
const markClass = "rounded-sm bg-[#ecd3a5] text-branding-black";

/** A field's text with its Hits marked. */
function marked(result: SearchResult, field: Field, text: string) {
  const out: ReactNode[] = [];
  let end = 0;
  for (const hit of result.hits) {
    if (hit.field !== field) continue;
    out.push(text.slice(end, hit.start));
    out.push(
      <mark key={hit.start} className={markClass}>
        {text.slice(hit.start, hit.end)}
      </mark>
    );
    end = hit.end;
  }
  out.push(text.slice(end));
  return out;
}

/** The text around the Result's first Hit in it, cut at word edges. */
function excerpt(result: SearchResult) {
  const hit = result.hits.find(({ field }) => field === "text");
  if (!hit) return null;
  const text = fieldsOf(result.item).text;
  let from = Math.max(0, hit.start - BEFORE);
  let to = Math.min(text.length, hit.end + AFTER);
  if (from > 0) from = text.indexOf(" ", from) + 1 || from;
  if (to < text.length) {
    const space = text.lastIndexOf(" ", to);
    if (space > hit.end) to = space;
  }
  const flat = (s: string) => s.replace(/\s+/g, " ");
  return (
    <>
      {from > 0 && "…"}
      {flat(text.slice(from, hit.start))}
      <mark className={markClass}>{text.slice(hit.start, hit.end)}</mark>
      {flat(text.slice(hit.end, to))}
      {to < text.length && "…"}
    </>
  );
}

/** Up and down move between rows, the last step up returning to the field. */
function onArrows(event: KeyboardEvent<HTMLElement>, onLeave: () => void) {
  if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
  event.preventDefault();
  const rows = Array.from(
    event.currentTarget.querySelectorAll<HTMLElement>("[data-row]")
  );
  const at = rows.indexOf(document.activeElement as HTMLElement);
  const next = at + (event.key === "ArrowDown" ? 1 : -1);
  if (next < 0) onLeave();
  else rows[Math.min(next, rows.length - 1)]?.focus();
}

export default function SearchResults({
  id,
  issues,
  found,
  query,
  loaded,
  failed,
  onRetry,
  onPick,
  onLeave,
}: {
  id: string;
  issues: IssueContents[];
  found: Search | null;
  query: string;
  loaded: number;
  failed: boolean;
  onRetry: () => void;
  onPick: (result: SearchResult) => void;
  onLeave: () => void;
}) {
  const t = useTranslations("NuGioiChungReader");
  const locale = useLocale();
  const [shown, setShown] = useState(PAGE);
  const [shownFor, setShownFor] = useState(found);
  if (shownFor !== found) {
    setShownFor(found);
    setShown(PAGE);
  }

  let body: ReactNode;
  if (failed)
    body = (
      <p className="p-6 text-[#595959]" role="alert">
        {t("loadFailed")}{" "}
        <button
          type="button"
          className="text-[#85590f] underline"
          onClick={onRetry}
        >
          {t("retry")}
        </button>
      </p>
    );
  else if (!found)
    body = (
      <p className="p-6 text-[#595959]">
        {t("searchLoading", { n: loaded, total: issues.length })}
      </p>
    );
  else if (!found.resultCount) {
    const wordList = queryWords(query);
    const short = wordList.join("").length < MIN_LENGTH;
    const hint = short
      ? t("hintShort")
      : wordList.length > 1
      ? t("hintWords")
      : null;
    body = (
      <div className="p-6">
        <p className="font-semibold">{t("noResults", { query })}</p>
        {hint && <p className="mt-1 text-[#595959]">{hint}</p>}
      </div>
    );
  } else {
    let left = shown;
    body = (
      <>
        <p className="px-5 pb-1 pt-4 text-sm text-[#595959]">
          {t("searchCount", {
            results: found.resultCount,
            issues: found.issueCount,
          })}
        </p>
        {found.groups.map(({ so, results }) => {
          if (left <= 0) return null;
          const drawn = results.slice(0, left);
          left -= drawn.length;
          const issue = issues.find((each) => each.so === so);
          return (
            <section key={so} aria-label={t("issue", { so })}>
              <h3 className="sticky top-0 z-[1] border-b border-black/10 bg-white px-5 py-2 text-sm font-semibold text-[#85590f]">
                {issue
                  ? t("issueDate", {
                      so,
                      date: formatIssueDate(issue.date, locale),
                    })
                  : t("issue", { so })}
              </h3>
              <ul lang="vi" className="px-2 py-1">
                {drawn.map((result) => {
                  const fields = fieldsOf(result.item);
                  const more = result.hits.length - 1;
                  return (
                    <li key={result.item.id}>
                      <button
                        type="button"
                        data-row
                        className="w-full rounded px-3 py-2 text-start [overflow-wrap:anywhere] hover:bg-black/5 focus-visible:bg-[#f4e7cf]"
                        onClick={() => onPick(result)}
                      >
                        <span className="block text-sm text-[#595959]">
                          {marked(result, "header", fields.header)}
                        </span>
                        <span className="block font-semibold">
                          {marked(result, "title", fields.title)}
                        </span>
                        <span className="flex items-baseline gap-3 text-sm">
                          <span className="min-w-0 flex-1 text-[#444]">
                            {excerpt(result)}
                          </span>
                          {more > 0 && (
                            <span className="shrink-0 text-[#595959]">
                              {t("moreHits", { n: more })}
                            </span>
                          )}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
        {shown < found.resultCount && (
          <div className="p-4 text-center">
            <button
              type="button"
              className="min-h-11 rounded-lg border border-[#85590f] px-4 text-[#85590f] hover:bg-[#f4e7cf]"
              onClick={() => setShown(shown + PAGE)}
            >
              {t("showMore")}
            </button>
          </div>
        )}
      </>
    );
  }

  return (
    <div
      id={id}
      role="region"
      aria-label={t("searchResults")}
      className="absolute inset-x-0 top-full h-[min(70dvh,100dvh_-_var(--stuck))] overflow-y-auto overscroll-contain border-b border-black/15 bg-white font-halyard shadow-2xl"
      onKeyDown={(event) => onArrows(event, onLeave)}
    >
      {body}
    </div>
  );
}

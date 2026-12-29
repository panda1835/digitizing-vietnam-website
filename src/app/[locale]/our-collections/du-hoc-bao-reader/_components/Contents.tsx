"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";

import { cn } from "@/lib/utils";
import { entryHelp, groupByMuc, type IssueContents } from "../_data/issues";
import { useIssueName } from "./useIssueName";

const listClass =
  "min-h-0 min-w-0 overflow-y-auto overflow-x-hidden overscroll-contain p-2";
const rowClass =
  "w-full rounded px-3 py-2 text-start [overflow-wrap:anywhere] hover:bg-black/5 aria-[current=true]:bg-[#f4e7cf] aria-[current=true]:font-semibold";

function PrintedContents({
  issue: { entries, items },
  activeId,
  onPickItem,
}: {
  issue: IssueContents;
  activeId: string | null;
  onPickItem: (id: string) => void;
}) {
  const t = useTranslations("DuHocBaoReader");
  const locale = useLocale();
  const illegible = entries.some(({ title, pages }) =>
    `${title}${pages}`.includes("□")
  );
  return (
    <ul
      aria-label={t("printedContents")}
      lang="vi"
      className={cn(listClass, "text-sm")}
    >
      {illegible && (
        <li lang={locale} className="px-3 py-2 text-[#595959]">
          {t("printedIllegible")}
        </li>
      )}
      {entries.map((entry, k) => {
        const help = entryHelp(entry, items);
        const line = (
          <>
            <span className="w-6 flex-none tabular-nums text-[#595959]">
              {entry.n}
            </span>
            <span className="min-w-0 flex-1">
              {entry.title}
              {entry.author && (
                <span className="font-normal text-[#595959]">
                  {" "}
                  · {entry.author}
                </span>
              )}
              {help && (
                <span className="block font-normal text-[#595959]">{help}</span>
              )}
            </span>
            {entry.pages && (
              <span
                lang={locale}
                className="flex-none font-normal tabular-nums text-[#595959]"
              >
                {t("printedPages", { pages: entry.pages })}
              </span>
            )}
          </>
        );
        const { item } = entry;
        return (
          <Fragment key={k}>
            {entry.section && entry.section !== entries[k - 1]?.section && (
              <li className="px-3 pb-1 pt-3 font-semibold text-[#85590f]">
                {entry.section}
              </li>
            )}
            <li className="max-w-[52rem]">
              {item ? (
                <button
                  type="button"
                  className={cn(rowClass, "flex gap-2")}
                  aria-current={item === activeId || undefined}
                  onClick={() => onPickItem(item)}
                >
                  {line}
                </button>
              ) : (
                <div className="flex gap-2 px-3 py-2 [overflow-wrap:anywhere]">
                  {line}
                </div>
              )}
            </li>
          </Fragment>
        );
      })}
    </ul>
  );
}

/** Picked in place of a Mục. */
const PRINTED = Symbol("printed Mục lục");

export default function Contents({
  issues,
  issueKey,
  activeId,
  onPickIssue,
  onPickItem,
}: {
  issues: IssueContents[];
  issueKey: string;
  activeId: string | null;
  onPickIssue: (key: string) => void;
  onPickItem: (id: string) => void;
}) {
  const t = useTranslations("DuHocBaoReader");
  const name = useIssueName();
  const locale = useLocale();
  const open = issues.find((issue) => issue.key === issueKey);
  const items = open?.items ?? [];
  const groups = groupByMuc(items);
  const [picked, setPicked] = useState<string | typeof PRINTED | undefined>(
    () => items.find((item) => item.id === activeId)?.muc
  );
  const printed = picked === PRINTED && open?.entries.length ? open : null;
  const current = printed
    ? null
    : groups.find(([muc]) => muc === picked) ?? groups[0];
  const issueListRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    const list = issueListRef.current;
    const row = list?.querySelector<HTMLElement>("[aria-current]");
    if (list && row)
      list.scrollTop +=
        row.getBoundingClientRect().top - list.getBoundingClientRect().top - 8;
  }, []);

  return (
    <div className="absolute inset-x-0 top-full grid h-[min(70dvh,100dvh_-_var(--stuck))] grid-cols-[6.5rem_minmax(0,1fr)] grid-rows-[minmax(0,2fr)_minmax(0,3fr)] border-b border-black/15 bg-white shadow-2xl md:grid-cols-[15rem_12rem_minmax(0,1fr)] md:grid-rows-[minmax(0,1fr)]">
      <ul
        ref={issueListRef}
        aria-label={t("issues")}
        className={cn(listClass, "row-span-full border-e border-black/15")}
      >
        {issues.map((issue) => (
          <li key={issue.key}>
            <button
              type="button"
              className={rowClass}
              aria-current={issue.key === issueKey || undefined}
              onClick={() => {
                // Someone reading the printed Mục lục goes on to the next Issue's.
                if (picked !== PRINTED) setPicked(undefined);
                onPickIssue(issue.key);
              }}
            >
              <span className="md:hidden">
                {name.short(issue)}
                <span className="block text-xs font-normal text-[#595959]">
                  {name.date(issue)}
                </span>
              </span>
              <span className="max-md:hidden">{name.full(issue)}</span>
            </button>
          </li>
        ))}
      </ul>
      <ul
        aria-label={t("sections")}
        lang="vi"
        className={cn(
          listClass,
          "border-b border-black/15 md:border-b-0 md:border-e"
        )}
      >
        {groups.map(([muc, members]) => (
          <li key={muc}>
            <button
              type="button"
              className={cn(rowClass, "flex justify-between gap-2")}
              aria-current={muc === current?.[0] || undefined}
              onClick={() => setPicked(muc)}
            >
              {muc}{" "}
              <span className="text-sm font-normal text-[#595959]">
                {members.length}
              </span>
            </button>
          </li>
        ))}
        {open && open.entries.length > 0 && (
          <li lang={locale} className="mt-2 border-t border-black/15 pt-2">
            <button
              type="button"
              className={rowClass}
              aria-current={!!printed || undefined}
              onClick={() => setPicked(PRINTED)}
            >
              {t("printedContents")}
            </button>
          </li>
        )}
      </ul>
      {printed && (
        <PrintedContents
          key={issueKey}
          issue={printed}
          activeId={activeId}
          onPickItem={onPickItem}
        />
      )}
      {current && (
        <ul
          key={`${issueKey}-${current[0]}`}
          aria-label={t("titles")}
          lang="vi"
          className={cn(
            listClass,
            "text-sm md:grid md:grid-cols-2 md:content-start md:gap-x-2"
          )}
        >
          {current[1].map((item) => (
            <li key={item.id}>
              <button
                type="button"
                className={rowClass}
                aria-current={item.id === activeId || undefined}
                onClick={() => onPickItem(item.id)}
              >
                {item.title}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

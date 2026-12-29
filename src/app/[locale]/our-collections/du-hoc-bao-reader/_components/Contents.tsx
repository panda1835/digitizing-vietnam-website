"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";

import { cn } from "@/lib/utils";
import { groupByMuc, type IssueContents } from "../_data/issues";
import { useIssueName } from "./useIssueName";

const listClass =
  "min-h-0 min-w-0 overflow-y-auto overflow-x-hidden overscroll-contain p-2";
const rowClass =
  "w-full rounded px-3 py-2 text-start [overflow-wrap:anywhere] hover:bg-black/5 aria-[current=true]:bg-[#f4e7cf] aria-[current=true]:font-semibold";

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
  const items = issues.find((issue) => issue.key === issueKey)?.items ?? [];
  const groups = groupByMuc(items);
  const [picked, setPicked] = useState(
    () => items.find((item) => item.id === activeId)?.muc
  );
  const current = groups.find(([muc]) => muc === picked) ?? groups[0];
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
                setPicked(undefined);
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
      </ul>
      <ul
        key={`${issueKey}-${current?.[0]}`}
        aria-label={t("titles")}
        lang="vi"
        className={cn(
          listClass,
          "text-sm md:grid md:grid-cols-2 md:content-start md:gap-x-2"
        )}
      >
        {current?.[1].map((item) => (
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
    </div>
  );
}

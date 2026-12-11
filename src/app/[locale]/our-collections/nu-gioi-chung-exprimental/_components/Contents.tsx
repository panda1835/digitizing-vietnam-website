"use client";

import { useEffect, useRef, useState } from "react";

import { groupByMuc, type IssueContents } from "../_data/issues";
import type { Labels } from "../_data/labels";
import styles from "../reader.module.css";

export default function Contents({
  issues,
  so,
  activeId,
  labels,
  onPickIssue,
  onPickItem,
}: {
  issues: IssueContents[];
  so: number;
  activeId: number | null;
  labels: Labels;
  onPickIssue: (so: number) => void;
  onPickItem: (id: number) => void;
}) {
  const items = issues.find((issue) => issue.so === so)?.items ?? [];
  const groups = groupByMuc(items);
  const [picked, setPicked] = useState(
    () => items.find((item) => item.id === activeId)?.muc
  );
  const current = groups.find(([muc]) => muc === picked) ?? groups[0];
  const issueList = useRef<HTMLUListElement>(null);

  useEffect(() => {
    const list = issueList.current;
    const row = list?.querySelector<HTMLElement>("[aria-current]");
    if (list && row)
      list.scrollTop +=
        row.getBoundingClientRect().top - list.getBoundingClientRect().top - 8;
  }, []);

  return (
    <div className={styles.contents}>
      <ul ref={issueList} aria-label={labels.issues}>
        {issues.map((issue) => (
          <li key={issue.so}>
            <button
              type="button"
              aria-current={issue.so === so || undefined}
              onClick={() => {
                setPicked(undefined);
                onPickIssue(issue.so);
              }}
            >
              <span className="md:hidden">{labels.issue(issue.so)}</span>
              <span className="max-md:hidden">
                {labels.issueDate(issue.so, issue.date)}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <ul aria-label={labels.sections} lang="vi">
        {groups.map(([muc, members]) => (
          <li key={muc}>
            <button
              type="button"
              aria-current={muc === current?.[0] || undefined}
              onClick={() => setPicked(muc)}
            >
              {muc} <span className={styles.count}>{members.length}</span>
            </button>
          </li>
        ))}
      </ul>
      <ul
        key={`${so}-${current?.[0]}`}
        className={styles.titles}
        aria-label={labels.titles}
        lang="vi"
      >
        {current?.[1].map((item) => (
          <li key={item.id}>
            <button
              type="button"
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

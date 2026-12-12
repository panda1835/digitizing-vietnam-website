"use client";

import { memo } from "react";
import { FileText, Link2 } from "lucide-react";

import type { Item } from "../_data/issues";
import type { Labels } from "../_data/labels";
import styles from "../reader.module.css";
import ItemMarkdown from "./ItemMarkdown";

export const articleId = (id: number) => `bai-${id}`;

type Actions = {
  labels: Labels;
  onViewScan: (id: number) => void;
  onCopyLink: (id: number) => void;
};

const Article = memo(function Article({
  item,
  active,
  labels,
  onViewScan,
  onCopyLink,
}: Actions & { item: Item; active: boolean }) {
  return (
    <article
      id={articleId(item.id)}
      tabIndex={-1}
      className={styles.article}
      data-active={active || undefined}
    >
      <div className={styles.meta}>
        <span lang="vi">
          <span className={styles.muc}>{item.muc}</span>
          {item.authors.length > 0 && ` · ${item.authors.join(" · ")}`}
        </span>
        <span className={styles.actions}>
          {item.regions.length > 0 && (
            <button
              type="button"
              className={styles.viewScan}
              onClick={() => onViewScan(item.id)}
            >
              <FileText className="h-4 w-4" aria-hidden /> {labels.viewScan}
            </button>
          )}
          <button type="button" onClick={() => onCopyLink(item.id)}>
            <Link2 className="h-4 w-4" aria-hidden /> {labels.copyLink}
          </button>
        </span>
      </div>
      <ItemMarkdown markdown={item.markdown} labels={labels} />
    </article>
  );
});

function TextPane({
  items,
  activeId,
  ...actions
}: Actions & { items: Item[]; activeId: number | null }) {
  return (
    <>
      {items.map((item) => (
        <Article
          key={item.id}
          item={item}
          active={item.id === activeId}
          {...actions}
        />
      ))}
    </>
  );
}

export default memo(TextPane);

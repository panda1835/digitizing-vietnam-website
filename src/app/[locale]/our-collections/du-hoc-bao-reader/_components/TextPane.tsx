"use client";

import { memo } from "react";
import { useTranslations } from "next-intl";
import { Copy, Link2 } from "lucide-react";

import { cn } from "@/lib/utils";
import type { Item } from "../_data/issues";
import { showsTitle } from "../_data/search";
import { sans } from "./fonts";
import ItemMarkdown from "./ItemMarkdown";

export const articleId = (id: string) => `bai-${id}`;

const actionClass =
  "inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-transparent px-3 hover:text-[#85590f]";

type Actions = {
  onCopyText: (id: string) => void;
  onCopyLink: (id: string) => void;
  onPick: (id: string) => void;
};

const Article = memo(function Article({
  item,
  active,
  first,
  onCopyText,
  onCopyLink,
  onPick,
}: Actions & { item: Item; active: boolean; first: boolean }) {
  const t = useTranslations("DuHocBaoReader");
  return (
    // A pointer's way to the Scans; the keyboard has the Mục lục and the red boxes.
    <article
      id={articleId(item.id)}
      data-item={item.id}
      tabIndex={-1}
      onClick={(event) => {
        // Ending a selection, or using the article's own controls, is not a pick.
        if (!window.getSelection()?.isCollapsed) return;
        if ((event.target as Element).closest("button, a, [role=dialog]"))
          return;
        onPick(item.id);
      }}
      className={cn(
        // Focused only by a jump, which tints it.
        "mx-auto max-w-[44rem] scroll-mt-[var(--stuck)] border-s-4 border-s-transparent py-4 pe-2 ps-4 focus:!outline-none",
        !first && "border-t border-t-black/10",
        active && "border-s-[#85590f] bg-[#faf3e6]"
      )}
    >
      <div
        className="mb-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-sm text-[#595959]"
        style={sans}
      >
        <span lang="vi" data-header>
          <span className="text-[#85590f]">{item.muc}</span>
          {item.authors.length > 0 && ` · ${item.authors.join(" · ")}`}
        </span>
        <span className="ms-auto flex flex-wrap gap-x-2 gap-y-1">
          <button
            type="button"
            className={cn(
              actionClass,
              "border-[#85590f] text-[#85590f] hover:bg-[#f4e7cf]"
            )}
            onClick={() => onCopyText(item.id)}
          >
            <Copy className="h-4 w-4" aria-hidden /> {t("copyText")}
          </button>
          <button
            type="button"
            className={actionClass}
            onClick={() => onCopyLink(item.id)}
          >
            <Link2 className="h-4 w-4" aria-hidden /> {t("copyLink")}
          </button>
        </span>
      </div>
      {showsTitle(item) && (
        <h2
          lang="vi"
          data-title
          className="mb-3 text-[1.2rem] leading-[1.4] text-[#85590f] [overflow-wrap:anywhere]"
        >
          {item.title}
        </h2>
      )}
      <ItemMarkdown markdown={item.markdown} />
    </article>
  );
});

function TextPane({
  items,
  activeId,
  ...actions
}: Actions & { items: Item[]; activeId: string | null }) {
  return (
    <>
      {items.map((item, index) => (
        <Article
          key={item.id}
          item={item}
          active={item.id === activeId}
          first={index === 0}
          {...actions}
        />
      ))}
    </>
  );
}

export default memo(TextPane);

"use client";

import { Fragment, memo } from "react";
import { useTranslations } from "next-intl";
import { Copy, Link2 } from "lucide-react";

import { cn } from "@/lib/utils";
import type { Item } from "../_data/issues";
import IconButton from "./IconButton";
import ItemMarkdown from "./ItemMarkdown";

export const articleId = (id: number) => `bai-${id}`;

type Actions = {
  onCopyText: (id: number) => void;
  onCopyLink: (id: number) => void;
  onPick: (id: number) => void;
};

const Article = memo(function Article({
  item,
  active,
  onCopyText,
  onCopyLink,
  onPick,
}: Actions & { item: Item; active: boolean }) {
  const t = useTranslations("NuGioiChungReader");
  return (
    // A pointer's way to the Scans; the keyboard has the Mục lục and the red boxes.
    <article
      id={articleId(item.id)}
      data-item={item.id}
      tabIndex={-1}
      onClick={(event) => {
        // The reader may have moved the Scans since; a stray click must not lose their place.
        if (active) return;
        // Ending a selection, or using the article's own controls, is not a pick.
        if (!window.getSelection()?.isCollapsed) return;
        if ((event.target as Element).closest("button, a, [role=dialog]"))
          return;
        onPick(item.id);
      }}
      className={cn(
        // Focused only by a jump, which tints it.
        "mx-auto max-w-[44rem] rounded-lg p-4 focus:!outline-none",
        active && "bg-[#f6f5f2]"
      )}
    >
      <div className="mb-1 flex items-start gap-2.5">
        <p
          lang="vi"
          data-header
          className="min-w-0 flex-1 py-1 font-bold [overflow-wrap:anywhere]"
        >
          {[item.muc, ...item.authors].join(" · ")}
        </p>
        <span className="flex shrink-0 gap-1">
          <IconButton label={t("copyText")} onClick={() => onCopyText(item.id)}>
            <Copy className="size-4" aria-hidden />
          </IconButton>
          <IconButton label={t("copyLink")} onClick={() => onCopyLink(item.id)}>
            <Link2 className="size-4" aria-hidden />
          </IconButton>
        </span>
      </div>
      <ItemMarkdown markdown={item.markdown} />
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
      {items.map((item, index) => (
        <Fragment key={item.id}>
          {index > 0 && (
            <div className="my-2.5 h-px bg-[#dfdfdf]" aria-hidden />
          )}
          <Article item={item} active={item.id === activeId} {...actions} />
        </Fragment>
      ))}
    </>
  );
}

export default memo(TextPane);

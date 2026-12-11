"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import {
  LayoutGrid,
  Maximize,
  Minimize,
  Minus,
  Plus,
  RectangleVertical,
  Rows3,
} from "lucide-react";

import IconButton from "./IconButton";
import PickMenu from "./PickMenu";

export const ZOOM = { min: 1, max: 3, step: 0.5 };
const LEVELS = [1, 1.5, 2, 2.5, 3];
const percent = (zoom: number) => `${Math.round(zoom * 100)}%`;

const layoutClass =
  "h-[30px] hover:!bg-white aria-pressed:bg-white aria-pressed:shadow-sm";

/** Two buttons for one choice: the Scans alone, or with their thumbnails. */
export function LayoutToggle({
  thumbnails,
  onThumbnails,
}: {
  thumbnails: boolean;
  onThumbnails: (thumbnails: boolean) => void;
}) {
  const t = useTranslations("NuGioiChungReader");
  return (
    <div className="flex shrink-0 rounded bg-[#eee] p-px">
      <IconButton
        label={t("hideThumbnails")}
        className={layoutClass}
        aria-pressed={!thumbnails}
        onClick={() => onThumbnails(false)}
      >
        <RectangleVertical className="size-4" aria-hidden />
      </IconButton>
      <IconButton
        label={t("showThumbnails")}
        className={layoutClass}
        aria-pressed={thumbnails}
        onClick={() => onThumbnails(true)}
      >
        <LayoutGrid className="size-4" aria-hidden />
      </IconButton>
    </div>
  );
}

export function FullScreenButton({
  full,
  onToggle,
}: {
  full: boolean;
  onToggle: () => void;
}) {
  const t = useTranslations("NuGioiChungReader");
  const Icon = full ? Minimize : Maximize;
  return (
    <IconButton
      label={t(full ? "leaveFullScreen" : "enterFullScreen")}
      onClick={onToggle}
    >
      <Icon className="size-4" aria-hidden />
    </IconButton>
  );
}

export function ShowArticles({
  showAll,
  onShowAll,
}: {
  showAll: boolean;
  onShowAll: (showAll: boolean) => void;
}) {
  const t = useTranslations("NuGioiChungReader");
  return (
    <IconButton
      label={t("showArticles")}
      aria-pressed={showAll}
      onClick={() => onShowAll(!showAll)}
    >
      <Rows3 className="size-4" aria-hidden />
    </IconButton>
  );
}

export function ZoomControls({
  zoom,
  onZoom,
}: {
  zoom: number;
  onZoom: (zoom: number) => void;
}) {
  const t = useTranslations("NuGioiChungReader");
  return (
    <div className="flex shrink-0 items-center gap-1.5">
      <IconButton
        label={t("zoomOut")}
        disabled={zoom <= ZOOM.min}
        onClick={() => onZoom(zoom - ZOOM.step)}
      >
        <Minus className="size-4" aria-hidden />
      </IconButton>
      <PickMenu
        label={t("chooseZoom")}
        value={zoom}
        options={LEVELS.map((level) => ({
          value: level,
          text: percent(level),
        }))}
        className="tabular-nums"
        onPick={onZoom}
      >
        {percent(zoom)}
      </PickMenu>
      <IconButton
        label={t("zoomIn")}
        disabled={zoom >= ZOOM.max}
        onClick={() => onZoom(zoom + ZOOM.step)}
      >
        <Plus className="size-4" aria-hidden />
      </IconButton>
    </div>
  );
}

/** The current page's number, which the reader can type over to go elsewhere. */
export function PageField({
  page,
  total,
  onPage,
}: {
  page: number;
  /** 0 until the Issue has loaded. */
  total: number;
  onPage: (page: number) => void;
}) {
  const t = useTranslations("NuGioiChungReader");
  const [draft, setDraft] = useState<string | null>(null);

  const apply = () => {
    if (draft === null) return;
    setDraft(null);
    const typed = draft.trim();
    const n = /^\d+$/.test(typed) ? Number(typed) : 0;
    if (n >= 1 && n <= total) onPage(n);
  };

  return (
    <div className="flex shrink-0 items-center gap-2 tabular-nums">
      <span className="max-[359px]:hidden md:max-lg:hidden" aria-hidden>
        {t("page")}
      </span>
      <input
        type="text"
        inputMode="numeric"
        enterKeyHint="go"
        autoComplete="off"
        className="h-8 w-[2.6875rem] rounded border border-[#cfcfcf] bg-white text-center focus:border-[#85590f]"
        aria-label={t("pageBox", { total })}
        disabled={!total}
        value={draft ?? (total ? page : "")}
        onFocus={(event) => event.target.select()}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={apply}
        onKeyDown={(event) => {
          if (event.key === "Enter") apply();
          else if (event.key === "Escape" && draft !== null) {
            // This Esc is used up here, and must not also end the focus on an article.
            event.preventDefault();
            setDraft(null);
          }
        }}
      />
      <span aria-hidden>/{total || "–"}</span>
    </div>
  );
}

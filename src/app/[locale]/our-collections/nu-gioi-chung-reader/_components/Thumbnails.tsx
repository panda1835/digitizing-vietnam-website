"use client";

import { memo, useEffect, useRef } from "react";
import { useTranslations } from "next-intl";

import { scanPreview, type Scan } from "../_data/issues";

/** The room left between the current thumbnail and the column's edge. */
const MARGIN = 20;

/** The column of numbered pages beside the Scans, which it follows. */
function Thumbnails({
  scans,
  count,
  page,
  onPick,
}: {
  scans: Scan[] | null;
  count: number;
  page: number;
  onPick: (page: number) => void;
}) {
  const t = useTranslations("NuGioiChungReader");
  const columnRef = useRef<HTMLElement>(null);

  // Runs on each new page, and again when the column's height changes.
  // Not scrollIntoView, which would move the window as well.
  useEffect(() => {
    const column = columnRef.current!;
    const follow = () => {
      const current = column.querySelector("[aria-current]");
      if (!current) return;
      const view = column.getBoundingClientRect();
      const { top, bottom } = current.getBoundingClientRect();
      if (top < view.top + MARGIN) column.scrollTop += top - view.top - MARGIN;
      else if (bottom > view.bottom - MARGIN)
        column.scrollTop += bottom - view.bottom + MARGIN;
    };
    const sized = new ResizeObserver(follow);
    sized.observe(column);
    return () => sized.disconnect();
  }, [page]);

  return (
    <nav
      ref={columnRef}
      aria-label={t("thumbnails")}
      className="h-full w-[177px] shrink-0 overflow-y-auto overscroll-contain border-e border-[#dfdfdf] bg-white p-5 [scrollbar-width:thin]"
    >
      <ul className="space-y-4">
        {Array.from({ length: count }, (_, k) => (
          <li key={k}>
            <button
              type="button"
              aria-label={t("thumbnail", { n: k + 1 })}
              aria-current={page === k + 1 || undefined}
              className="flex w-full flex-col items-center gap-2.5 rounded-md border border-transparent bg-[#f8f8f8] py-2 leading-tight tabular-nums hover:bg-[#f4e7cf] aria-[current=true]:border-[#85590f] aria-[current=true]:bg-[#f4e7cf] aria-[current=true]:font-medium"
              onClick={() => onPick(k + 1)}
            >
              <span className="block h-[152px] w-[121px] max-w-full">
                {scans?.[k] && (
                  // eslint-disable-next-line @next/next/no-img-element -- the very copy the sheet loads, so that no other is asked for.
                  <img
                    src={scanPreview(scans[k])}
                    alt=""
                    decoding="async"
                    className="size-full object-contain"
                  />
                )}
              </span>
              {k + 1}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export default memo(Thumbnails);

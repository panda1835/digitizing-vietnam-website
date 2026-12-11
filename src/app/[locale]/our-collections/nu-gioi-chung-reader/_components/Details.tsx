"use client";

import { useLayoutEffect, type RefObject } from "react";
import { useLocale, useTranslations } from "next-intl";

import { merriweather } from "@/fonts/merriweather";
import { cn } from "@/lib/utils";
import { detailRows } from "../_data/details";
import {
  formatIssueDate,
  type DetailField,
  type IssueContents,
} from "../_data/issues";

export default function Details({
  issue,
  fields,
  scrollerRef,
}: {
  issue: IssueContents;
  fields: DetailField[];
  /** The panel these details scroll in. */
  scrollerRef: RefObject<HTMLDivElement>;
}) {
  const t = useTranslations("NuGioiChungReader");
  const locale = useLocale();
  const { so, date } = issue;

  useLayoutEffect(() => {
    scrollerRef.current!.scrollTop = 0;
  }, [so, scrollerRef]);

  return (
    <div className="space-y-4 p-6 font-halyard [overflow-wrap:anywhere] max-md:pb-20">
      <h3 className={cn(merriweather.className, "text-lg font-bold")}>
        {t("cite", { so, date: formatIssueDate(date, locale) })}
      </h3>
      <dl className="space-y-4">
        {detailRows(fields, locale).map(({ label, value }) => (
          <div key={label}>
            <dt className="text-[#636363]">{label}:</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

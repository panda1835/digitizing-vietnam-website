"use client";

import { Fragment, memo, type ReactNode } from "react";
import { useTranslations } from "next-intl";

import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { blocksOf, runsOf, type Block, type Run } from "../_data/itemText";

type Translate = ReturnType<typeof useTranslations<"DuHocBaoReader">>;

const drawRuns = (runs: Run[], t: Translate): ReactNode[] =>
  runs.map((run, k) => {
    if (run.kind === "text") return run.text;
    if (run.kind === "bold")
      return <strong key={k}>{drawRuns(run.runs, t)}</strong>;
    if (run.kind === "drawing")
      return (
        <span
          key={k}
          className="inline-block border border-dashed border-[#8a8a8a] px-[0.6rem] py-[0.1rem] text-[0.875rem] text-[#595959]"
        >
          <span data-unsearched>{t("drawing")} </span>
          {run.text}
        </span>
      );
    return (
      <Popover key={k}>
        <PopoverTrigger
          className="text-[#6d6d6d]"
          title={t("illegible")}
          aria-label={t("illegible")}
        >
          {run.text}
        </PopoverTrigger>
        <PopoverContent className="w-auto px-3 py-2 text-sm">
          {t("illegible")}
        </PopoverContent>
      </Popover>
    );
  });

/** In characters. Longer cells wrap, or a table of names and notes runs far off the page. */
const LONG_CELL = 24;

function drawBlock(block: Block, t: Translate) {
  const draw = (line: string) => drawRuns(runsOf(line), t);
  if (block.kind === "heading") {
    const Heading = block.level === 2 ? "h2" : "h3";
    return (
      <Heading
        className={cn(
          "font-bold leading-[1.4]",
          block.level === 2 ? "text-[1.2rem]" : "text-[1.05rem]"
        )}
      >
        {draw(block.text)}
      </Heading>
    );
  }
  if (block.kind === "lines")
    return (
      <p>
        {block.lines.map((line, k) => (
          <Fragment key={k}>
            {k > 0 && <br />}
            {draw(line)}
          </Fragment>
        ))}
      </p>
    );
  const row = (each: string[], Cell: "th" | "td", k: number) => (
    <tr key={k}>
      {each.map((cell, c) => (
        <Cell
          key={c}
          className={cn(
            "py-[0.15rem] pe-4 text-start align-top",
            cell.length > LONG_CELL
              ? "min-w-36 md:min-w-48"
              : "whitespace-nowrap"
          )}
        >
          {draw(cell)}
        </Cell>
      ))}
    </tr>
  );
  return (
    <div className="overflow-x-auto" tabIndex={0}>
      <table>
        {block.head.length > 0 && (
          <thead>{block.head.map((each, k) => row(each, "th", k))}</thead>
        )}
        <tbody>{block.rows.map((each, k) => row(each, "td", k))}</tbody>
      </table>
    </div>
  );
}

function ItemMarkdown({ markdown }: { markdown: string }) {
  const t = useTranslations("DuHocBaoReader");
  return (
    <div
      lang="vi"
      data-text
      className="flow-root space-y-[0.8rem] break-words text-base leading-[1.75]"
    >
      {blocksOf(markdown).map((block, k) => (
        <Fragment key={k}>{drawBlock(block, t)}</Fragment>
      ))}
    </div>
  );
}

export default memo(ItemMarkdown);

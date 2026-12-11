"use client";

import { Fragment, memo, type ReactNode } from "react";
import { useTranslations } from "next-intl";

import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  cells,
  HEADING,
  INLINE,
  RULE,
  splitNotes,
  TABLE_DIVIDER,
  unpark,
} from "../_data/itemText";

type Notes = Map<string, string>;
type Translate = ReturnType<typeof useTranslations<"NuGioiChungReader">>;

function inline(text: string, notes: Notes, t: Translate): ReactNode[] {
  const out: ReactNode[] = [];
  let end = 0;
  for (const match of Array.from(text.matchAll(INLINE))) {
    const [whole, boldItalic, bold, italic, picture, illegible, call] = match;
    const at = match.index ?? 0;
    // The text writes calls as "(7)", which may also be just a number.
    if (call && !notes.has(call)) continue;
    if (at > end) out.push(unpark(text.slice(end, at)));
    end = at + whole.length;
    if (boldItalic)
      out.push(
        <strong key={at}>
          <em>{inline(boldItalic, notes, t)}</em>
        </strong>
      );
    else if (bold) out.push(<strong key={at}>{inline(bold, notes, t)}</strong>);
    else if (italic) out.push(<em key={at}>{inline(italic, notes, t)}</em>);
    else if (picture)
      out.push(
        <span
          key={at}
          data-unsearched
          className="inline-block border border-dashed border-[#8a8a8a] px-[0.6rem] py-[0.1rem] text-[0.8rem] text-[#595959]"
        >
          {t("picture")}
        </span>
      );
    else if (illegible)
      out.push(
        <Popover key={at}>
          <PopoverTrigger
            className="text-[#6d6d6d]"
            title={t("illegible")}
            aria-label={t("illegible")}
          >
            [?]
          </PopoverTrigger>
          <PopoverContent className="z-[60] w-auto px-3 py-2 text-sm">
            {t("illegible")}
          </PopoverContent>
        </Popover>
      );
    else if (call)
      out.push(
        <Popover key={at}>
          <PopoverTrigger
            className="text-[#85590f] underline"
            aria-label={t("footnote", { n: call })}
          >
            ({call})
          </PopoverTrigger>
          <PopoverContent
            lang="vi"
            className="z-[60] max-h-80 w-96 max-w-[90vw] overflow-y-auto whitespace-pre-line text-sm leading-relaxed"
          >
            ({call}) {inline(notes.get(call)!, new Map(), t)}
          </PopoverContent>
        </Popover>
      );
  }
  if (end < text.length) out.push(unpark(text.slice(end)));
  return out;
}

function ItemMarkdown({ markdown }: { markdown: string }) {
  const t = useTranslations("NuGioiChungReader");
  const { lines, noteList } = splitNotes(markdown);
  const notes: Notes = new Map();
  for (const [n, text] of noteList) if (!notes.has(n)) notes.set(n, text);

  const blocks: ReactNode[] = [];
  let paragraph: string[] = [];
  let table: string[] = [];
  const render = (text: string) => inline(text, notes, t);

  const flush = () => {
    if (paragraph.length)
      blocks.push(
        <p key={blocks.length}>
          {paragraph.map((line, i) => (
            <Fragment key={i}>
              {i > 0 && <br />}
              {render(line)}
            </Fragment>
          ))}
        </p>
      );
    if (table.length) {
      const headed = TABLE_DIVIDER.test(table[1] ?? "");
      const rows = table.filter((line) => !TABLE_DIVIDER.test(line));
      blocks.push(
        <div key={blocks.length} className="overflow-x-auto" tabIndex={0}>
          <table>
            <tbody>
              {rows.map((row, r) => {
                const Cell = headed && r === 0 ? "th" : "td";
                return (
                  <tr key={r}>
                    {cells(row).map((cell, c) => (
                      <Cell
                        key={c}
                        className="whitespace-nowrap py-[0.15rem] pe-3 text-start align-top first:min-w-28 first:whitespace-normal"
                      >
                        {render(cell)}
                      </Cell>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      );
    }
    paragraph = [];
    table = [];
  };

  for (const line of lines) {
    const heading = HEADING.exec(line);
    if (!line.trim()) flush();
    else if (heading) {
      flush();
      blocks.push(
        <h2
          key={blocks.length}
          className="text-[1.2rem] font-bold leading-[1.4]"
        >
          {render(heading[1])}
        </h2>
      );
    } else if (RULE.test(line)) {
      flush();
      blocks.push(
        <hr key={blocks.length} className="mx-auto !my-4 w-24 border-[#ccc]" />
      );
    } else if (line.trimStart().startsWith("|")) {
      if (paragraph.length) flush();
      table.push(line);
    } else {
      if (table.length) flush();
      paragraph.push(line);
    }
  }
  flush();

  return (
    <div
      lang="vi"
      data-text
      className="flow-root space-y-[0.8rem] break-words text-base leading-[1.75]"
    >
      {blocks}
      {noteList.length > 0 && (
        <ul
          className="whitespace-pre-line border-t border-[#ccc] pt-2 text-[0.85rem] text-[#444]"
          aria-label={t("footnotes")}
        >
          {noteList.map(([n, text], i) => (
            <li key={i}>
              ({n}) {inline(text, new Map(), t)}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default memo(ItemMarkdown);

"use client";

import { Fragment, memo, type ReactNode } from "react";
import { useTranslations } from "next-intl";

import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

type Notes = Map<string, string>;
type Translate = ReturnType<typeof useTranslations<"NuGioiChungReader">>;

const FOOTNOTE = /^\[\^([^\]]+)\]:?\s*(.*)$/;
const RULE = /^\s*(?:(?:\*\s*){3,}|-{3,})$/;
const HEADING = /^#{1,6}\s+(.*)$/;
const TABLE_DIVIDER = /^\s*\|[\s:|-]+$/;
const EMPHASIS = /\*\*\*(.+?)\*\*\*|\*\*(.+?)\*\*|\*(.+?)\*/g;
const INLINE = new RegExp(
  `${EMPHASIS.source}|(\\[Hình\\])|(\\[\\?\\])|\\((\\w{1,3})\\)`,
  "g"
);

// Escaped punctuation is parked in the private use area while the Markdown is parsed.
const park = (s: string) =>
  s.replace(/\\([$*_|\\[\]])/g, (_, c: string) =>
    String.fromCharCode(0xe000 + c.charCodeAt(0))
  );
const unpark = (s: string) =>
  s.replace(/[\ue000-\ue07f]/g, (c) =>
    String.fromCharCode(c.charCodeAt(0) - 0xe000)
  );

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
          <PopoverContent className="w-auto px-3 py-2 text-sm">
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
            className="max-h-80 w-96 max-w-[90vw] overflow-y-auto whitespace-pre-line text-sm leading-relaxed"
          >
            ({call}) {inline(notes.get(call)!, new Map(), t)}
          </PopoverContent>
        </Popover>
      );
  }
  if (end < text.length) out.push(unpark(text.slice(end)));
  return out;
}

const cells = (line: string) =>
  line
    .trim()
    .replace(/^\||\|$/g, "")
    .split("|")
    .map((cell) => cell.trim());

/** The text's lines, with escaped punctuation parked, and its footnotes taken out. */
function splitNotes(markdown: string) {
  const noteList: [string, string][] = [];
  // Forced line breaks come as a trailing backslash, some of them as a literal "\\n".
  const lines: string[] = [];
  let inNote = false;
  for (const line of park(
    markdown.replace(/\\n(?![a-z])|\\$/gm, (mark) =>
      mark === "\\" ? "" : "\n"
    )
  ).split("\n")) {
    const note = FOOTNOTE.exec(line);
    if (note) noteList.push([note[1], note[2]]);
    // A note runs on until a blank line.
    else if (inNote && line.trim())
      noteList[noteList.length - 1][1] += `\n${line}`;
    else lines.push(line);
    inNote = note !== null || (inNote && line.trim() !== "");
  }
  return { lines, noteList };
}

/** The Item's text for the clipboard: no Markdown, footnotes at the end. */
export function plainText(markdown: string) {
  const flat = (text: string) => {
    // Emphasis can nest, as the page renders it.
    let out = text;
    for (let was = ""; was !== out; ) {
      was = out;
      out = out.replace(EMPHASIS, "$1$2$3");
    }
    return unpark(out);
  };
  const { lines, noteList } = splitNotes(markdown);
  const blocks: string[] = [];
  let block: string[] = [];
  const flush = () => {
    if (block.length) blocks.push(block.join("\n"));
    block = [];
  };
  for (const line of lines) {
    const heading = HEADING.exec(line);
    if (!line.trim()) flush();
    else if (heading) {
      flush();
      blocks.push(flat(heading[1]));
    } else if (RULE.test(line)) {
      flush();
      blocks.push("* * *");
    } else if (line.trimStart().startsWith("|")) {
      // Tabs between cells, so a table pastes into a spreadsheet.
      if (!TABLE_DIVIDER.test(line))
        block.push(cells(line).map(flat).join("\t"));
    } else block.push(flat(line));
  }
  flush();
  if (noteList.length)
    blocks.push(noteList.map(([n, text]) => `(${n}) ${flat(text)}`).join("\n"));
  return blocks.join("\n\n");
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

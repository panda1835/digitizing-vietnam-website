"use client";

import { Fragment, memo, type ReactNode } from "react";

import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import type { Labels } from "../_data/labels";
import styles from "../reader.module.css";

type Notes = Map<string, string>;

const FOOTNOTE = /^\[\^([^\]]+)\]:?\s*(.*)$/;
const RULE = /^\s*(?:(?:\*\s*){3,}|-{3,})$/;
const HEADING = /^#{1,6}\s+(.*)$/;
const TABLE_DIVIDER = /^\s*\|[\s:|-]+$/;
const INLINE =
  /\*\*\*(.+?)\*\*\*|\*\*(.+?)\*\*|\*(.+?)\*|(\[Hình\])|(\[\?\])|\((\w{1,3})\)/g;

// Escaped punctuation is parked in the private use area while the Markdown is parsed.
const park = (s: string) =>
  s.replace(/\\([$*_|\\[\]])/g, (_, c: string) =>
    String.fromCharCode(0xe000 + c.charCodeAt(0))
  );
const unpark = (s: string) =>
  s.replace(/[\ue000-\ue07f]/g, (c) =>
    String.fromCharCode(c.charCodeAt(0) - 0xe000)
  );

function inline(text: string, notes: Notes, labels: Labels): ReactNode[] {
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
          <em>{inline(boldItalic, notes, labels)}</em>
        </strong>
      );
    else if (bold)
      out.push(<strong key={at}>{inline(bold, notes, labels)}</strong>);
    else if (italic)
      out.push(<em key={at}>{inline(italic, notes, labels)}</em>);
    else if (picture)
      out.push(
        <span key={at} className={styles.picture}>
          {labels.picture}
        </span>
      );
    else if (illegible)
      out.push(
        <Popover key={at}>
          <PopoverTrigger
            className={styles.illegible}
            title={labels.illegible}
            aria-label={labels.illegible}
          >
            [?]
          </PopoverTrigger>
          <PopoverContent className="w-auto px-3 py-2 text-sm">
            {labels.illegible}
          </PopoverContent>
        </Popover>
      );
    else if (call)
      out.push(
        <Popover key={at}>
          <PopoverTrigger
            className={styles.call}
            aria-label={labels.footnote(call)}
          >
            ({call})
          </PopoverTrigger>
          <PopoverContent
            lang="vi"
            className="max-h-80 w-96 max-w-[90vw] overflow-y-auto whitespace-pre-line text-sm leading-relaxed"
          >
            ({call}) {inline(notes.get(call)!, new Map(), labels)}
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

function ItemMarkdown({
  markdown,
  labels,
}: {
  markdown: string;
  labels: Labels;
}) {
  const notes: Notes = new Map();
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
  for (const [n, text] of noteList) if (!notes.has(n)) notes.set(n, text);

  const blocks: ReactNode[] = [];
  let paragraph: string[] = [];
  let table: string[] = [];
  const render = (text: string) => inline(text, notes, labels);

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
        <div key={blocks.length} className={styles.table} tabIndex={0}>
          <table>
            <tbody>
              {rows.map((row, r) => {
                const Cell = headed && r === 0 ? "th" : "td";
                return (
                  <tr key={r}>
                    {cells(row).map((cell, c) => (
                      <Cell key={c}>{render(cell)}</Cell>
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
      blocks.push(<h2 key={blocks.length}>{render(heading[1])}</h2>);
    } else if (RULE.test(line)) {
      flush();
      blocks.push(<hr key={blocks.length} />);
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
    <div lang="vi" className={styles.markdown}>
      {blocks}
      {noteList.length > 0 && (
        <ul className={styles.notes} aria-label={labels.footnotes}>
          {noteList.map(([n, text], i) => (
            <li key={i}>
              ({n}) {inline(text, new Map(), labels)}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default memo(ItemMarkdown);

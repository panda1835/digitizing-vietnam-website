// How an Item's Markdown reads as text. The page, the search and the clipboard
// all read it through blocksOf and runsOf, so that a Hit is marked on the words
// that were searched. Pure and written in erasable TypeScript only, so that the
// tests run it in Node with the types stripped.

/** `lines` keeps each printed line, verse and prose alike. */
export type Block =
  | { kind: "heading"; level: 2 | 3; text: string }
  | { kind: "lines"; lines: string[] }
  | { kind: "table"; head: string[][]; rows: string[][] };

export type Run =
  | { kind: "text" | "illegible" | "drawing"; text: string }
  | { kind: "bold"; runs: Run[] };

const HEADING = /^(#{2,3})\s+(.*)$/;
const TABLE_DIVIDER = /^\|(\s*:?-+:?\s*\|)+$/;
// Some tables come without their outer bars.
const TABLE_ROW = /^\||\s\|\s/;

const cells = (line: string) =>
  line
    .replace(/^\||\|$/g, "")
    .split("|")
    .map((cell) => cell.trim());

function tableOf(lines: string[]): Block {
  const divider = lines.findIndex((line) => TABLE_DIVIDER.test(line));
  const rows = (some: string[]) =>
    some.filter((line) => !TABLE_DIVIDER.test(line)).map(cells);
  return {
    kind: "table",
    // Markdown needs a heading row, so tables printed without one have it blank.
    head: rows(lines.slice(0, Math.max(divider, 0))).filter((row) =>
      row.some(Boolean)
    ),
    rows: rows(lines.slice(divider + 1)),
  };
}

export function blocksOf(markdown: string): Block[] {
  const blocks: Block[] = [];
  let kind: "lines" | "table" = "lines";
  let held: string[] = [];
  const flush = () => {
    if (held.length)
      blocks.push(kind === "table" ? tableOf(held) : { kind, lines: held });
    held = [];
  };
  for (const raw of markdown.split("\n")) {
    const line = raw.trim();
    const heading = HEADING.exec(line);
    if (!line || heading) flush();
    if (heading)
      blocks.push({
        kind: "heading",
        level: heading[1].length === 2 ? 2 : 3,
        text: heading[2],
      });
    else if (line) {
      const next = TABLE_ROW.test(line) ? "table" : "lines";
      if (next !== kind) flush();
      kind = next;
      held.push(line);
    }
  }
  flush();
  return blocks;
}

const INLINE = /\*\*(.+?)\*\*|(□+)|\[Hình:\s*([^\]]+)\]/g;

export function runsOf(line: string): Run[] {
  const runs: Run[] = [];
  let end = 0;
  for (const match of Array.from(line.matchAll(INLINE))) {
    const [whole, bold, illegible, drawing] = match;
    const at = match.index ?? 0;
    if (at > end) runs.push({ kind: "text", text: line.slice(end, at) });
    end = at + whole.length;
    if (bold) runs.push({ kind: "bold", runs: runsOf(bold) });
    else if (illegible) runs.push({ kind: "illegible", text: illegible });
    else runs.push({ kind: "drawing", text: drawing });
  }
  if (end < line.length) runs.push({ kind: "text", text: line.slice(end) });
  return runs;
}

const flatRuns = (runs: Run[], drawing: (text: string) => string): string =>
  runs
    .map((run) => {
      if (run.kind === "bold") return flatRuns(run.runs, drawing);
      return run.kind === "drawing" ? drawing(run.text) : run.text;
    })
    .join("");

const flat = (line: string, drawing: (text: string) => string) =>
  flatRuns(runsOf(line), drawing);

/** The Item's text for the clipboard, without Markdown. */
export function plainText(markdown: string) {
  const line = (text: string) => flat(text, (drawing) => `[Hình: ${drawing}]`);
  return blocksOf(markdown)
    .map((block) => {
      if (block.kind === "heading") return line(block.text);
      if (block.kind === "lines") return block.lines.map(line).join("\n");
      // Tabs between cells, so a table pastes into a spreadsheet.
      return [...block.head, ...block.rows]
        .map((row) => row.map(line).join("\t"))
        .join("\n");
    })
    .join("\n\n");
}

/**
 * The Item's text as the page shows it, one line per heading, printed line and
 * table cell, without the empty ones. hitRanges.ts reads the page the same way.
 */
export function renderedText(markdown: string) {
  return blocksOf(markdown)
    .flatMap((block) => {
      if (block.kind === "heading") return [block.text];
      if (block.kind === "lines") return block.lines;
      return [...block.head, ...block.rows].flat();
    })
    .map((line) => flat(line, (drawing) => drawing))
    .filter(Boolean)
    .join("\n");
}

export type Language = "han" | "quocNgu" | "french";

// Written as strings: the site's TypeScript target has no "u" flag for literals.
const HAN_LETTER = new RegExp("\\p{Script=Han}", "gu");
const LATIN_WORD = new RegExp("\\p{Script=Latin}+", "gu");
// Letters French never has; it shares the rest of Quốc ngữ's accents.
const VIETNAMESE_LETTER = /[ăđơưĂĐƠƯ\u1ea0-\u1ef9]/;

/**
 * Above the few Vietnamese names in a French text, and well below the share of
 * words with these letters in Quốc ngữ.
 */
const QUOC_NGU_SHARE = 0.15;

/**
 * The language most of an Item's text is in. The export doesn't say, and a
 * Version's Mục is often the same in both languages.
 */
export function languageOf(markdown: string): Language {
  // A drawing's description is ours, in Quốc ngữ whatever the Item is in.
  const text = markdown.replace(/\[Hình:[^\]]*\]/g, "");
  const words = text.match(LATIN_WORD) ?? [];
  if ((text.match(HAN_LETTER) ?? []).length > words.length) return "han";
  const vietnamese = words.filter((word) => VIETNAMESE_LETTER.test(word));
  return vietnamese.length > words.length * QUOC_NGU_SHARE
    ? "quocNgu"
    : "french";
}

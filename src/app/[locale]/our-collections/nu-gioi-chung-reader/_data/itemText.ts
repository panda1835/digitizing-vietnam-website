// How an Item's Markdown reads as text. Pure and written in erasable
// TypeScript only, so that search.test.mjs runs it in Node with the types
// stripped; ItemMarkdown renders from the same pieces.

export const FOOTNOTE = /^\[\^([^\]]+)\]:?\s*(.*)$/;
export const RULE = /^\s*(?:(?:\*\s*){3,}|-{3,})$/;
export const HEADING = /^#{1,6}\s+(.*)$/;
export const TABLE_DIVIDER = /^\s*\|[\s:|-]+$/;
export const EMPHASIS = /\*\*\*(.+?)\*\*\*|\*\*(.+?)\*\*|\*(.+?)\*/g;
export const INLINE = new RegExp(
  `${EMPHASIS.source}|(\\[Hình\\])|(\\[\\?\\])|\\((\\w{1,3})\\)`,
  "g"
);

// Escaped punctuation is parked in the private use area while the Markdown is parsed.
const park = (s: string) =>
  s.replace(/\\([$*_|\\[\]])/g, (_, c: string) =>
    String.fromCharCode(0xe000 + c.charCodeAt(0))
  );
export const unpark = (s: string) =>
  s.replace(/[-]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xe000));

export const cells = (line: string) =>
  line
    .trim()
    .replace(/^\||\|$/g, "")
    .split("|")
    .map((cell) => cell.trim());

/** The text's lines, with escaped punctuation parked, and its footnotes taken out. */
export function splitNotes(markdown: string) {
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

/** The text an inline run shows on the page, with "[Hình]" left out as the page's marks leave it out. */
function inlineText(text: string, notes: Set<string>): string {
  let out = "";
  let end = 0;
  for (const match of Array.from(text.matchAll(INLINE))) {
    const [whole, boldItalic, bold, italic, , illegible, call] = match;
    const at = match.index ?? 0;
    if (call && !notes.has(call)) continue;
    if (at > end) out += unpark(text.slice(end, at));
    end = at + whole.length;
    const inner = boldItalic ?? bold ?? italic;
    if (inner !== undefined) out += inlineText(inner, notes);
    else if (illegible) out += "[?]";
    else if (call) out += `(${call})`;
  }
  if (end < text.length) out += unpark(text.slice(end));
  return out;
}

/**
 * The Item's text as the page shows it, one line per heading, line of a
 * paragraph, table cell and footnote, without the empty ones. The page's
 * marks read the rendered text the same way, so positions agree.
 */
export function renderedText(markdown: string) {
  const { lines, noteList } = splitNotes(markdown);
  const notes = new Set(noteList.map(([n]) => n));
  const out: string[] = [];
  for (const line of lines) {
    const heading = HEADING.exec(line);
    if (!line.trim() || RULE.test(line)) continue;
    if (heading) out.push(inlineText(heading[1], notes));
    else if (line.trimStart().startsWith("|")) {
      if (!TABLE_DIVIDER.test(line))
        for (const cell of cells(line)) out.push(inlineText(cell, notes));
    } else out.push(inlineText(line, notes));
  }
  for (const [n, text] of noteList)
    out.push(`(${n}) ${inlineText(text, new Set())}`);
  return out.filter((line) => line !== "").join("\n");
}

import { readdir, readFile, writeFile } from "node:fs/promises";

const directory = new URL("../data/dictionaries/taberd/", import.meta.url);
const markdownDirectory = new URL("md/", directory);
const filenames = (await readdir(markdownDirectory))
  .filter((filename) => /^taberd-\d{4}\.md$/.test(filename))
  .sort();

if (!filenames.length) throw new Error("No Taberd OCR Markdown files found");

const pages = await Promise.all(
  filenames.map(async (filename) => {
    const markdown = await readFile(
      new URL(filename, markdownDirectory),
      "utf8"
    );
    const lines = [];
    let headwordIndex = null;

    for (const [index, rawLine] of markdown.split(/\r?\n/).entries()) {
      if (!rawLine.includes("|")) continue;

      const text = rawLine
        .trim()
        .replace(/-\\n\s*/g, "-")
        .replace(/\\n/g, " ");
      if (/^\[[^\]]+\]\s*\|/.test(text)) headwordIndex = lines.length;
      lines.push({ line: index + 1, text, headwordIndex });
    }

    const scanId = filename.slice(0, -3);
    const page = Number(
      markdown.match(/<!--\s*page\s+(\d+)\s*-->/i)?.[1] ??
        Number(scanId.slice(-4)) - 68
    );
    return { scanId, page, lines };
  })
);

await writeFile(new URL("search.json", directory), JSON.stringify(pages));
console.log(`Built Taberd OCR search for ${pages.length} scans`);

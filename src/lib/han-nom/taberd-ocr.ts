import { readFile } from "node:fs/promises";
import path from "node:path";
import pages from "../../../data/dictionaries/taberd/search.json";
import type {
  TaberdDictionaryEntry,
  TaberdOcrMatch,
  TaberdOcrSearch,
} from "@/app/[locale]/tools/han-nom-dictionaries/taberd/types";
import { getTaberdEntryScanIds } from "@/app/[locale]/tools/han-nom-dictionaries/taberd/utils";
import type { ScanBox } from "@/components/common/ScanHighlights";

const hanCharacter = "\\p{Script=Han}";
const spacedHan = new RegExp(`(${hanCharacter})\\s+(?=${hanCharacter})`, "gu");
const latinWordStart = new RegExp("^[\\p{Script=Latin}\\p{N}]", "u");
const latinWordEnd = new RegExp("[\\p{Script=Latin}\\p{M}\\p{N}]$", "u");
const wordCharacter = "[\\p{L}\\p{M}\\p{N}]";
const wordJoiner = "[-'’]";
const positionedToken = new RegExp(
  `${hanCharacter}|□|[\\p{Script=Latin}\\p{N}][\\p{Script=Latin}\\p{M}\\p{N}]*`,
  "gu"
);
const resultLimit = 30;

function normalize(text: string) {
  return text
    .normalize("NFC")
    .toLowerCase()
    .replace(/[\u00ad\u2010\u2011]/g, "-")
    .replace(/\s+/g, " ")
    .replace(spacedHan, "$1")
    .trim();
}

const searchablePages = pages.map(({ scanId, page, lines }) => ({
  scanId,
  page,
  lines: lines.map(({ text, ...line }) => ({
    ...line,
    text,
    searchable: normalize(text),
    // Han Nom from OCR is unreliable, so mention search only uses the text after "|".
    quocNgu: normalize(text.slice(text.indexOf("|") + 1)),
  })),
}));
const scansById = new Map(searchablePages.map((page) => [page.scanId, page]));
type SearchLine = typeof searchablePages[number]["lines"][number];
type LocatedMatch = Omit<TaberdOcrMatch, "boxes"> & { searchable: string };
type PositionedToken = { line: number; index: number; box: ScanBox };
type ScanCoordinates = {
  words: (PositionedToken & { text: string })[];
  glyphs: (PositionedToken & { glyph: string })[];
};

function queryPattern(query: string) {
  const normalized = normalize(query);
  if (!normalized) return null;

  const escaped = normalized.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const startBoundary = latinWordStart.test(normalized)
    ? `(?<!${wordCharacter}(?:${wordJoiner})?)`
    : "";
  const endBoundary = latinWordEnd.test(normalized)
    ? `(?!(?:${wordJoiner})?${wordCharacter})`
    : "";
  return new RegExp(`${startBoundary}${escaped}${endBoundary}`, "u");
}

async function loadCoordinates(
  scanId: string
): Promise<ScanCoordinates | null> {
  const filename = path.join(
    process.cwd(),
    "data/dictionaries/taberd/json",
    `${scanId}.json`
  );
  try {
    return JSON.parse(await readFile(filename, "utf8"));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
      console.error(`Could not load OCR coordinates for ${scanId}`, error);
    }
    return null;
  }
}

function getMatchBoxes(
  line: Pick<SearchLine, "line" | "searchable">,
  pattern: RegExp,
  coordinates: ScanCoordinates
) {
  const match = pattern.exec(line.searchable);
  if (!match) return [];

  const words = coordinates.words
    .filter((token) => token.line === line.line)
    .sort((a, b) => a.index - b.index);
  const glyphs = coordinates.glyphs
    .filter((token) => token.line === line.line)
    .sort((a, b) => a.index - b.index);
  const positions = new Map<string, ScanBox[]>();
  for (const { text, box } of [
    ...words,
    ...glyphs.map(({ glyph, ...token }) => ({ ...token, text: glyph })),
  ]) {
    for (const [token] of Array.from(
      normalize(text).matchAll(positionedToken)
    )) {
      const existing = positions.get(token) ?? [];
      existing.push(box);
      positions.set(token, existing);
    }
  }

  const sourceTokens = Array.from(line.searchable.matchAll(positionedToken));
  const end = match.index + match[0].length;
  const boxes = new Set<ScanBox>();
  for (const token of sourceTokens) {
    const offset = token.index ?? 0;
    if (offset < match.index || offset + token[0].length > end) continue;

    const candidates = positions.get(token[0]);
    const occurrences = sourceTokens.filter(([text]) => text === token[0]);
    // Occurrence order disambiguates repeated words. A count mismatch is ambiguous.
    if (candidates?.length === occurrences.length) {
      const box = candidates[occurrences.indexOf(token)];
      if (
        box.every(
          (value) => Number.isFinite(value) && value >= 0 && value <= 1
        ) &&
        box[0] < box[2] &&
        box[1] < box[3]
      )
        boxes.add(box);
    }
  }
  return Array.from(boxes);
}

export async function searchTaberdOcr(
  query: string,
  requestedPage = 1
): Promise<TaberdOcrSearch> {
  const pattern = queryPattern(query);
  if (!pattern) return { matches: [], total: 0, page: 1, pageCount: 1 };
  const normalizedQuery = normalize(query);

  const headwordMatches: LocatedMatch[] = [];
  const otherMatches: LocatedMatch[] = [];

  for (const { scanId, page, lines } of searchablePages) {
    const isMention = (line: SearchLine, index: number) => {
      if (!pattern.test(line.quocNgu)) return false;
      if (line.headwordIndex !== index) return true;

      const [glyphs, definition] = line.searchable.split("|");
      const nom = normalize(glyphs.trim().replace(/^\[|\]$/g, ""));
      const name = normalize(definition?.split(/[,;.(]/, 1)[0] ?? "");
      return normalizedQuery !== nom && normalizedQuery !== name;
    };
    const match =
      lines.find(
        (line, index) => line.headwordIndex === index && isMention(line, index)
      ) ?? lines.find(isMention);
    if (!match) continue;

    const headword =
      match.headwordIndex === null ? null : lines[match.headwordIndex];
    const result = {
      scanId,
      page,
      line: match.line,
      snippet: match.text,
      context: headword && headword !== match ? headword.text : null,
      searchable: match.searchable,
    };
    (headword === match ? headwordMatches : otherMatches).push(result);
  }

  const matches = [...headwordMatches, ...otherMatches];
  const pageCount = Math.max(1, Math.ceil(matches.length / resultLimit));
  const page = Number.isSafeInteger(requestedPage)
    ? Math.min(pageCount, Math.max(1, requestedPage))
    : 1;
  const offset = (page - 1) * resultLimit;
  const visibleMatches = await Promise.all(
    matches
      .slice(offset, offset + resultLimit)
      .map(async ({ searchable, ...result }) => {
        const coordinates = await loadCoordinates(result.scanId);
        const line = { line: result.line, searchable };
        const boxes = coordinates
          ? getMatchBoxes(line, pattern, coordinates)
          : [];
        return { ...result, boxes };
      })
  );
  return {
    matches: visibleMatches,
    total: matches.length,
    page,
    pageCount,
  };
}

export async function highlightTaberdEntries(
  entries: TaberdDictionaryEntry[],
  query: string
) {
  const pattern = queryPattern(query);
  if (!pattern) return entries;

  const coordinatesById = new Map<string, Promise<ScanCoordinates | null>>();
  return Promise.all(
    entries.map(async (entry) => {
      if (!entry.pages) return entry;

      const pairs = await Promise.all(
        getTaberdEntryScanIds(entry.pages).map(async (scanId) => {
          const scan = scansById.get(scanId);
          if (!scan) return null;

          const nom = queryPattern(entry.nom ?? "");
          const quocNgu = queryPattern(entry.qn ?? "");
          const match = scan.lines.find((line, index) => {
            if (line.headwordIndex !== index || !pattern.test(line.searchable))
              return false;
            const [glyphs, definition] = line.searchable.split("|");
            const headword = definition?.trim().split(/[,;.(]/, 1)[0] ?? "";
            return (
              (!nom || nom.test(glyphs)) && (!quocNgu || quocNgu.test(headword))
            );
          });
          if (!match) return null;

          let coordinates = coordinatesById.get(scanId);
          if (!coordinates) {
            coordinates = loadCoordinates(scanId);
            coordinatesById.set(scanId, coordinates);
          }
          const data = await coordinates;
          const boxes = data ? getMatchBoxes(match, pattern, data) : [];
          return boxes.length ? ([scanId, boxes] as const) : null;
        })
      );
      return {
        ...entry,
        scanBoxes: Object.fromEntries(pairs.filter((pair) => pair !== null)),
      };
    })
  );
}

// Search across every Issue of the reading page. Pure and written in erasable
// TypeScript only, so that search.test.mjs runs it in Node with the types
// stripped.

import { normalizeSearchText } from "@/lib/utils";
import type { Item } from "./issues";
import { renderedText } from "./itemText";

/** The three texts of an Item a query is looked for in. */
export type Field = "title" | "header" | "text";
export type Fields = Record<Field, string>;

/** One place a query is found, as positions in one field's original text. */
export type Hit = { field: Field; start: number; end: number };

export type SearchResult = {
  key: string;
  item: Item;
  /** In field order (title, header, text), then by position. */
  hits: Hit[];
  /** Whether the title holds the query, which ranks the Result first. */
  inTitle: boolean;
};

export type IssueResults = { key: string; results: SearchResult[] };

/** A Hit in the order the stepper visits them: `hit` indexes the Result's hits. */
export type Step = { key: string; id: string; hit: number };

export type Search = {
  query: string;
  groups: IssueResults[];
  resultCount: number;
  issueCount: number;
  hitCount: number;
  steps: Step[];
};

export const headerLine = (item: Pick<Item, "muc" | "authors">) =>
  [item.muc, ...item.authors].join(" · ");

const fieldCache = new WeakMap<Item, Fields>();

/** The texts a query is looked for in, as the page shows them. */
export function fieldsOf(item: Item): Fields {
  let fields = fieldCache.get(item);
  if (!fields) {
    fields = {
      title: item.title,
      header: headerLine(item),
      text: renderedText(item.markdown),
    };
    fieldCache.set(item, fields);
  }
  return fields;
}

/**
 * Text folded for matching, with each folded character's place in the
 * original. Runs of spaces, hyphens and apostrophes fold to one space, since the
 * bulletin writes compounds as "Du-học", lines break anywhere, and French
 * elisions are printed with either apostrophe.
 */
type Folded = { text: string; starts: number[]; ends: number[] };

const SPACE = /[\s\-‐‑‒–—'’]/;
const LIGATURES: Record<string, string> = { œ: "oe", æ: "ae" };

// Written as strings: the site's TypeScript target has no "u" flag for literals.
const HAN = new RegExp("\\p{Script=Han}", "u");

function fold(original: string): Folded {
  let text = "";
  const starts: number[] = [];
  const ends: number[] = [];
  let at = 0;
  let last = "";
  for (const char of original) {
    const end = at + char.length;
    if (SPACE.test(char)) {
      if (text.endsWith(" ")) ends[ends.length - 1] = end;
      else {
        text += " ";
        starts.push(at);
        ends.push(end);
      }
    } else {
      // Hán has no spaces between words: one in it is only how it was printed.
      if (HAN.test(char) && HAN.test(last) && text.endsWith(" ")) {
        text = text.slice(0, -1);
        starts.pop();
        ends.pop();
      }
      last = char;
      const letter = normalizeSearchText(char);
      const folded = LIGATURES[letter] ?? letter;
      // A combining mark folds to nothing, and belongs to the letter before it.
      if (!folded && ends.length) ends[ends.length - 1] = end;
      text += folded;
      // One place for each UTF-16 unit, as text is indexed: rare Hán and Nôm take two.
      for (let k = 0; k < folded.length; k++) {
        starts.push(at);
        ends.push(end);
      }
    }
    at = end;
  }
  return { text, starts, ends };
}

const foldCache = new WeakMap<Item, Record<Field, Folded>>();

function foldedFieldsOf(item: Item) {
  let folded = foldCache.get(item);
  if (!folded) {
    const fields = fieldsOf(item);
    folded = {
      title: fold(fields.title),
      header: fold(fields.header),
      text: fold(fields.text),
    };
    foldCache.set(item, folded);
  }
  return folded;
}

const MIN_LETTERS = 2;

/** Whether a query is long enough to run: a Hán or Nôm character is a word by itself. */
export const isLongEnough = (words: string[]) =>
  words.join("").length >= MIN_LETTERS || words.some((word) => HAN.test(word));

const PUNCTUATION =
  /[!-\/:-@[-`{-~\u00a1-\u00bf\u2000-\u206f\u3000-\u303f\uff01-\uff0f\uff1a-\uff20]/g;

/**
 * The query's words, folded. Its punctuation is dropped, since readers paste
 * text with stray commas and full stops; the text's own punctuation still
 * stands between words, so a phrase never runs across a sentence.
 */
export function queryWords(query: string) {
  return fold(query.replace(PUNCTUATION, " ")).text.split(" ").filter(Boolean);
}

function phraseOf(query: string) {
  const words = queryWords(query);
  return isLongEnough(words) ? words.join(" ") : "";
}

// "□" stands for a character that can't be read, so beside a letter it is one.
const WORDY = new RegExp("[\\p{Script=Latin}\\p{Nd}□]", "u");

/**
 * Where a phrase starts in folded text. Latin must start and end a word, or
 * folding would find "hanh" in "chánh" and "an" in "anh"; Hán and Nôm have
 * no spaces between words, so they are found anywhere.
 */
function placesOf(text: string, phrase: string) {
  const wordyStart = WORDY.test(phrase[0]);
  const wordyEnd = WORDY.test(phrase[phrase.length - 1]);
  const places: number[] = [];
  let at = text.indexOf(phrase);
  while (at !== -1) {
    const after = at + phrase.length;
    const ok =
      !(wordyStart && at > 0 && WORDY.test(text[at - 1])) &&
      !(wordyEnd && after < text.length && WORDY.test(text[after]));
    if (ok) places.push(at);
    at = text.indexOf(phrase, ok ? after : at + 1);
  }
  return places;
}

function spansOf(folded: Folded, phrase: string) {
  return placesOf(folded.text, phrase).map((at) => ({
    start: folded.starts[at],
    end: folded.ends[at + phrase.length - 1],
  }));
}

/**
 * Whether the page shows the Item's title above its text: not when the text
 * opens with it, punctuation aside, nor when it only repeats the Mục, as a
 * cover's does. A title ending in "…" is the text's opening cut short.
 */
export function showsTitle(item: Item) {
  const { title, text } = fieldsOf(item);
  if (title === item.muc) return false;
  const opening = queryWords(title).join(" ");
  // Long enough to hold the title however it is spaced, without folding it all.
  const start = queryWords(text.slice(0, title.length * 4 + 100)).join(" ");
  return title.trimEnd().endsWith("…")
    ? !start.startsWith(opening)
    : placesOf(start, opening)[0] !== 0;
}

const FIELDS: Field[] = ["title", "header", "text"];

function hitsOf(item: Item, phrase: string) {
  const folded = foldedFieldsOf(item);
  const hits: Hit[] = [];
  for (const field of FIELDS)
    for (const span of spansOf(folded[field], phrase))
      hits.push({ field, ...span });
  const shown = showsTitle(item)
    ? hits
    : hits.filter(({ field }) => field !== "title");
  if (!shown.length) return null;
  return {
    hits: shown,
    inTitle: hits.some(({ field }) => field === "title"),
  };
}

/**
 * The Items of every Issue holding the query as a phrase, its words together
 * and in order, in any of their fields: the open Issue's first, then in the
 * order given, and within an Issue those with the query in their title first.
 */
export function search(
  issues: { key: string; items: Item[] }[],
  query: string,
  openKey: string
): Search {
  const phrase = phraseOf(query);
  const groups: IssueResults[] = [];
  if (phrase) {
    const ordered = [
      ...issues.filter(({ key }) => key === openKey),
      ...issues.filter(({ key }) => key !== openKey),
    ];
    for (const { key, items } of ordered) {
      const results: SearchResult[] = [];
      for (const item of items) {
        const found = hitsOf(item, phrase);
        if (found) results.push({ key, item, ...found });
      }
      results.sort((a, b) => Number(b.inTitle) - Number(a.inTitle));
      if (results.length) groups.push({ key, results });
    }
  }
  const steps: Step[] = [];
  for (const { key, results } of groups)
    for (const { item, hits } of results)
      hits.forEach((_, hit) => steps.push({ key, id: item.id, hit }));
  return {
    query,
    groups,
    resultCount: groups.reduce((sum, { results }) => sum + results.length, 0),
    issueCount: groups.length,
    hitCount: steps.length,
    steps,
  };
}

/** The step `by` away from step `at`, wrapping at either end. */
export function stepFrom(found: Search, at: number, by: 1 | -1) {
  const count = found.steps.length;
  if (!count) return -1;
  return (((at + by) % count) + count) % count;
}

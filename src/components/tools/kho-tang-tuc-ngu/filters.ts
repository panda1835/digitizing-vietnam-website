import { AVAILABLE_LETTERS, ProverbEntry } from "./data";

export const FLAGS = ["notes", "variants", "correction"] as const;
export type Flag = typeof FLAGS[number];
/** The `letter` that browses every letter, saved as `l=all`. */
export const ALL_LETTERS = "all";

/**
 * Everything the reader has chosen, as kept in the URL query. With a
 * Tiểu chủ đề chosen the list spans every letter, so `letter` is optional
 * ("" for all); without one, the list is one letter or ALL_LETTERS.
 */
export interface Filters {
  topic: string;
  letter: string;
  query: string;
  sources: string[];
  flags: Flag[];
}

export function parseFilters(params: URLSearchParams): Filters {
  const topic = params.get("cd") ?? "";
  const letter = params.get("l") ?? "";
  return {
    topic,
    letter: AVAILABLE_LETTERS.includes(letter)
      ? letter
      : topic
      ? ""
      : letter === ALL_LETTERS
      ? ALL_LETTERS
      : AVAILABLE_LETTERS[0],
    query: params.get("q") ?? "",
    sources: (params.get("src") ?? "").split(",").filter(Boolean),
    flags: (params.get("f") ?? "")
      .split(",")
      .filter((f): f is Flag => FLAGS.includes(f as Flag)),
  };
}

export function serializeFilters(f: Filters): string {
  const params = new URLSearchParams();
  if (f.topic) params.set("cd", f.topic);
  if (f.letter) params.set("l", f.letter);
  if (f.query) params.set("q", f.query);
  if (f.sources.length) params.set("src", f.sources.join(","));
  if (f.flags.length) params.set("f", f.flags.join(","));
  return params.toString();
}

export function matchesFacets(e: ProverbEntry, f: Filters): boolean {
  if (f.sources.length && !f.sources.some((s) => e.sources.includes(s)))
    return false;
  if (f.flags.includes("notes") && !e.has_notes) return false;
  if (f.flags.includes("variants") && !e.has_variants) return false;
  if (f.flags.includes("correction") && !e.has_correction) return false;
  return true;
}

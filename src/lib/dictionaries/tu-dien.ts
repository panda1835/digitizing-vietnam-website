import MiniSearch from "minisearch";

export interface TuDienEntry {
  id: string;
  poem: string;
  category?: string;
  explanation?: string;
  letter?: string;
}

export const TU_DIEN_ALPHABET = [
  "A",
  "B",
  "C",
  "D",
  "Đ",
  "E",
  "G",
  "H",
  "I",
  "K",
  "L",
  "M",
  "N",
  "O",
  "P",
  "Q",
  "R",
  "S",
  "T",
  "U",
  "V",
  "X",
  "Y",
];

export const tuDienFileLetter = (letter: string) =>
  letter === "Đ" ? "D" : letter;

export function firstLetter(poem: string): string {
  return (
    poem
      .replace(/^['"\s]+/, "")
      .charAt(0)
      .toUpperCase() || "A"
  );
}

export function entriesForLetter(entries: TuDienEntry[], letter: string) {
  return letter === "D" || letter === "Đ"
    ? entries.filter((entry) => firstLetter(entry.poem) === letter)
    : entries;
}

export const cleanCategory = (category?: string) =>
  (category ?? "").replace(/[()]/g, "").trim().toUpperCase();

export const tuDienScanUrl = (id: string) =>
  `https://iiif.digitizingvietnam.com/iiif/2/tu-dien-thanh-ngu-tuc-ngu-ca-dao-viet-nam/output-folder/${id}.png/full/full/0/default.jpg`;

const letters = new Map<string, Promise<TuDienEntry[]>>();
let searchIndex: Promise<MiniSearch<TuDienEntry>> | undefined;

export async function fetchJson<T>(url: string): Promise<T> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  return response.json();
}

/** Share successful and pending requests between the dictionary and proverb modal. */
export function fetchTuDienLetter(letter: string): Promise<TuDienEntry[]> {
  const file = tuDienFileLetter(letter);
  let pending = letters.get(file);
  if (!pending) {
    pending = fetchJson<TuDienEntry[]>(
      `/data/folklore-studies/letters/${encodeURIComponent(file)}.json`
    ).catch((error) => {
      letters.delete(file);
      throw error;
    });
    letters.set(file, pending);
  }
  return pending;
}

export async function fetchTuDienEntry({
  id,
  letter,
}: {
  id: string;
  letter: string;
}) {
  const entries = await fetchTuDienLetter(letter);
  return entries.find((entry) => entry.id === id) ?? null;
}

export function loadTuDienSearch(): Promise<MiniSearch<TuDienEntry>> {
  if (!searchIndex) {
    searchIndex = fetchJson<TuDienEntry[]>(
      "/data/folklore-studies/search-index.json"
    )
      .then((entries) => {
        const index = new MiniSearch<TuDienEntry>({
          fields: ["poem"],
          storeFields: ["id", "poem", "category", "letter"],
          searchOptions: { prefix: true, fuzzy: 0.2 },
        });
        index.addAll(entries);
        return index;
      })
      .catch((error) => {
        searchIndex = undefined;
        throw error;
      });
  }
  return searchIndex;
}

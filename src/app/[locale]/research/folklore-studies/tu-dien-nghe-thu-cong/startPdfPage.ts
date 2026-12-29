import { readFileSync } from "fs";
import { join } from "path";
import { parseBook } from "./parseBook";

let pdfPages: Map<string, number> | undefined;

/** The 1-based page of the scan's PDF an Entry starts on, if the slug names one. */
export const getStartPdfPage = (slug: string): number | undefined => {
  pdfPages ??= new Map(
    parseBook(
      readFileSync(
        join(process.cwd(), "public/data/tu-dien-nghe-thu-cong/book.md"),
        "utf-8"
      )
    ).entries.map((entry) => [
      entry.slug,
      // Each scan is a two-page spread: PDF page n shows printed pages 2n-4 and 2n-3.
      Math.floor((entry.startPage + 4) / 2),
    ])
  );
  return pdfPages.get(slug);
};

import { readFileSync } from "fs";
import { join } from "path";
import { parseBook } from "./parseBook";

let cachedStarts: { slug: string; pdfPage: number }[] | undefined;

/** Book order, which is also scan order. */
const entryStarts = () =>
  (cachedStarts ??= parseBook(
    readFileSync(
      join(process.cwd(), "public/data/tu-dien-nghe-thu-cong/book.md"),
      "utf-8"
    )
  ).entries.map(({ slug, startPage }) => ({
    slug,
    // Each scan is a two-page spread: PDF page n shows printed pages 2n-4 and 2n-3.
    pdfPage: Math.floor((startPage + 4) / 2),
  })));

/** The 1-based page of the scan's PDF an Entry starts on, if the slug names one. */
export const getStartPdfPage = (slug: string): number | undefined =>
  entryStarts().find((entry) => entry.slug === slug)?.pdfPage;

/** The last Entry that starts on or before the given PDF page. */
export const getSlugByPdfPage = (pdfPage: number): string | undefined =>
  entryStarts()
    .filter((entry) => entry.pdfPage <= pdfPage)
    .pop()?.slug;

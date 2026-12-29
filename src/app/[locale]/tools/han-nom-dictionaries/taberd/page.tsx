import { getTranslations } from "next-intl/server";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Merriweather } from "next/font/google";
import { Card, CardContent } from "@/components/ui/card";
import Entry from "./Entry";
import DictionarySearchBar from "../DictionarySearchBar";
import { hdwd } from "./hdwd";
import type { TaberdSearchResponse } from "./types";
import TaberdScanPreview from "./TaberdScanPreview";

const merriweather = Merriweather({ weight: "300", subsets: ["vietnamese"] });
function splitOcrText(line: string) {
  const text = line
    .slice(line.indexOf("|") + 1)
    .replace(/\s*}\s*/g, " ")
    .trim();
  const separator = text.search(/[,;.](?=\s|$)/);
  const beforePunctuation = separator < 0 ? text : text.slice(0, separator);
  // Some OCR lines omit the comma after a trailing headword shorthand.
  const trailingShorthand = /\s—\s+(?=[a-zæœ]+\s+[a-zæœ]+$)/i.exec(
    beforePunctuation
  );
  if (trailingShorthand) {
    const boundary = trailingShorthand.index + trailingShorthand[0].length;
    return {
      name: text.slice(0, boundary).trim(),
      latin: text.slice(boundary),
    };
  }
  if (separator < 0) return { name: text, latin: "" };
  return {
    name: text.slice(0, separator).trim(),
    latin: text.slice(separator + 1).trim(),
  };
}

function highlightKeyword(text: string, keyword: string) {
  if (!keyword) return text;

  const query = keyword.normalize("NFC");
  const escaped = query
    .replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
    .replace(/\s+/g, "\\s+");
  const word = "[\\p{L}\\p{M}\\p{N}]";
  const joiner = "[-‐‑'’]";
  const start = new RegExp("^[\\p{Script=Latin}\\p{N}]", "u").test(query)
    ? `(?<!${word}(?:${joiner})?)`
    : "";
  const end = new RegExp("[\\p{Script=Latin}\\p{M}\\p{N}]$", "u").test(query)
    ? `(?!(?:${joiner})?${word})`
    : "";
  const pattern = new RegExp(`(${start}${escaped}${end})`, "iu");
  return text
    .normalize("NFC")
    .split(pattern)
    .map((part, index) =>
      index % 2 ? (
        <mark
          key={index}
          className="bg-transparent font-bold text-branding-brown"
        >
          {part}
        </mark>
      ) : (
        part
      )
    );
}

export default async function DictionaryPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; ocrPage?: string }>;
}) {
  const t = await getTranslations();
  const taberd = await getTranslations(
    "Tools.han-nom-dictionaries.dictionaries.taberd"
  );
  const { q, ocrPage } = await searchParams;
  const searchWord = q?.trim();
  let results: TaberdSearchResponse | null = null;
  if (searchWord) {
    const apiUrl =
      process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000/api";
    const params = new URLSearchParams({ q: searchWord, include: "ocr" });
    if (ocrPage) params.set("ocrPage", ocrPage);
    try {
      const response = await fetch(
        `${apiUrl}/han-nom-dictionary/taberd?${params}`,
        { cache: "no-store" }
      );
      if (response.ok) {
        const body = await response.json();
        // An older API deployment returns a bare entry array.
        if (Array.isArray(body?.entries)) results = body;
        else console.error("Unexpected Taberd search response from", apiUrl);
      }
    } catch (error) {
      console.error("Taberd search request failed", error);
    }
  }

  const ocr = results?.ocr;
  const ocrHeading = taberd("ocr-heading", { keyword: searchWord ?? "" });
  const ocrPageHref = (page: number) =>
    `?${new URLSearchParams({
      q: searchWord ?? "",
      ocrPage: String(page),
    })}#taberd-ocr`;

  return (
    <div className="">
      <div className={`${merriweather.className} text-branding-black text-4xl`}>
        {taberd("name")}
      </div>

      <div className={`font-['Helvetica_Neue'] font-light text-base my-6`}>
        <span>{taberd("author")}</span>
      </div>
      <div className="mx-auto">
        <div className="flex gap-4 mb-6 items-center">
          <DictionarySearchBar
            searchWord={searchWord}
            placeholder={taberd("search-placeholder")}
            hdwd_list={hdwd}
          />
        </div>
      </div>
      {searchWord && !results ? (
        <p role="status">{taberd("search-unavailable")}</p>
      ) : null}
      {results?.entriesUnavailable ? (
        <p role="status" className="mb-4">
          {taberd("entries-unavailable")}
        </p>
      ) : null}
      {results &&
      !results.entriesUnavailable &&
      !results.entries.length &&
      !ocr?.total ? (
        <div className="text-center text-lg font-['Helvetica_Neue'] font-light text-branding-black">
          {t("Tools.han-nom-dictionaries.no-result")}
        </div>
      ) : null}
      {results?.entries.map((entry) => (
        <Entry key={entry.id} entry={entry} />
      ))}
      {ocr && ocr.total > 0 ? (
        <section
          id="taberd-ocr"
          aria-labelledby="taberd-ocr-heading"
          className="mt-8 scroll-mt-24"
        >
          <h2
            id="taberd-ocr-heading"
            className="text-2xl font-normal text-branding-brown"
          >
            {ocrHeading}
          </h2>
          <p className="mt-2 text-sm text-slate-600">
            {taberd("ocr-count", { count: ocr.total })}
          </p>
          <ul className="mt-4">
            {ocr.matches.map(({ scanId, page, snippet, context, boxes }) => {
              const { name, latin } = splitOcrText(snippet);
              const headword = context ? splitOcrText(context).name : "";
              const displayName =
                headword && name.includes("—")
                  ? name.replace(/—/g, () => headword).toLocaleLowerCase("vi")
                  : name;

              return (
                <li key={scanId}>
                  <Card className="mb-4">
                    <CardContent>
                      <div className="mt-4 flex items-start justify-between gap-4">
                        <div className="min-w-0">
                          <p className="mb-2 break-words text-lg">
                            {highlightKeyword(displayName, searchWord ?? "")}
                          </p>
                          {latin && (
                            <p className="mb-2 break-words text-lg">
                              {highlightKeyword(latin, searchWord ?? "")}
                            </p>
                          )}
                          <p className="text-lg">
                            {taberd.rich("ocr-printed-page", {
                              page,
                              label: (text) => <strong>{text}</strong>,
                            })}
                          </p>
                        </div>
                        <TaberdScanPreview
                          scanId={scanId}
                          boxes={boxes}
                          label={taberd("ocr-scan", { scan: scanId.slice(-4) })}
                        />
                      </div>
                    </CardContent>
                  </Card>
                </li>
              );
            })}
          </ul>
          {ocr.pageCount > 1 ? (
            <nav
              aria-label={ocrHeading}
              className="mt-4 grid grid-cols-[2.25rem_auto_2.25rem] items-center justify-center gap-4 text-sm"
            >
              {ocr.page > 1 ? (
                <a
                  className="col-start-1 row-start-1 inline-flex h-9 w-9 items-center justify-center rounded-md hover:bg-stone-100"
                  href={ocrPageHref(ocr.page - 1)}
                  aria-label={taberd("ocr-previous")}
                >
                  <ArrowLeft size={20} aria-hidden="true" />
                </a>
              ) : null}
              <span className="col-start-2 row-start-1 text-center">
                {taberd("ocr-page", { page: ocr.page, total: ocr.pageCount })}
              </span>
              {ocr.page < ocr.pageCount ? (
                <a
                  className="col-start-3 row-start-1 inline-flex h-9 w-9 items-center justify-center rounded-md hover:bg-stone-100"
                  href={ocrPageHref(ocr.page + 1)}
                  aria-label={taberd("ocr-next")}
                >
                  <ArrowRight size={20} aria-hidden="true" />
                </a>
              ) : null}
            </nav>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}

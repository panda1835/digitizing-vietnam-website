"use client";

import { useEffect, useState } from "react";
import LookupableHanNomText from "@/components/common/LookupableHanNomText";
import type { Transcription } from "./transcriptions";

type ParsedPages = Record<string, string[]>;

function parseTranscript(
  raw: string,
  distinguishRepeatedFolios: boolean
): ParsedPages {
  const normalized = raw.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n");
  const lines = normalized.split("\n");
  const pages: ParsedPages = {};
  const folioCounts: Record<string, number> = {};
  let currentPage = "";

  for (const line of lines) {
    // Only folio markers open a page. Bracketed notes are part of the text.
    // The volume 17 source has a stray character in its [150rơ] marker.
    const pageMatch = line.trim().match(/^\[\s*(\d+[rv]?)(?:ơ)?\s*\]$/i);
    if (pageMatch) {
      const folio = pageMatch[1].toLowerCase();
      const count = (folioCounts[folio] ?? 0) + 1;
      folioCounts[folio] = count;
      currentPage =
        distinguishRepeatedFolios && count > 1 ? `${folio}:${count}` : folio;
      if (!pages[currentPage]) {
        pages[currentPage] = [];
      }
      continue;
    }

    if (!currentPage) {
      continue;
    }

    const content = line.trim();
    if (content) {
      pages[currentPage].push(content);
    }
  }

  return pages;
}

async function fetchTranscript(
  file: string | undefined,
  distinguishRepeatedFolios: boolean
): Promise<ParsedPages> {
  if (!file) {
    return {};
  }

  try {
    const response = await fetch(`/philipphe-binh/${file}`, {
      cache: "force-cache",
    });
    if (!response.ok) {
      return {};
    }
    const rawText = await response.text();
    return parseTranscript(rawText, distinguishRepeatedFolios);
  } catch {
    return {};
  }
}

function getSpreadPagesFromCanvasId(
  canvasId: string,
  transcription: Transcription
): string[] {
  const match = canvasId.match(/\/canvas\/p0*(\d+)$/i);
  if (!match) {
    return [];
  }

  const canvasNumber = Number(match[1]);
  if (!Number.isFinite(canvasNumber) || canvasNumber <= 0) {
    return [];
  }

  if ("folios" in transcription) {
    const offset = canvasNumber - transcription.firstCanvas;
    if (!transcription.folios[offset]) {
      return [];
    }
    const versoCanvas = canvasNumber - (canvasNumber % 2);
    return [versoCanvas, versoCanvas + 1]
      .map((canvas) => transcription.folios[canvas - transcription.firstCanvas])
      .filter(Boolean);
  }

  const normalizedCanvas = canvasNumber - (transcription.firstRectoCanvas - 2);
  if (!Number.isFinite(normalizedCanvas) || normalizedCanvas <= 0) {
    return [];
  }

  const recto = Math.ceil(normalizedCanvas / 2);
  const verso = recto - 1;

  if (verso <= 0) {
    return [`${recto}r`];
  }

  return [`${recto}r`, `${verso}v`];
}

export default function PhilippheBinhAnnotations({
  locale,
  transcription,
  canvasId,
}: {
  locale: string;
  transcription: Transcription;
  canvasId: string;
}) {
  const [nomByPage, setNomByPage] = useState<ParsedPages>({});
  const [qnByPage, setQnByPage] = useState<ParsedPages>({});
  const [isLoading, setIsLoading] = useState(true);
  const distinguishRepeatedFolios =
    "folios" in transcription &&
    Boolean(transcription.distinguishRepeatedFolios);

  useEffect(() => {
    let isMounted = true;

    setIsLoading(true);
    Promise.all([
      fetchTranscript(transcription.nom, distinguishRepeatedFolios),
      fetchTranscript(transcription.qn, distinguishRepeatedFolios),
    ]).then(([nom, qn]) => {
      if (!isMounted) {
        return;
      }
      setNomByPage(nom);
      setQnByPage(qn);
      setIsLoading(false);
    });

    return () => {
      isMounted = false;
    };
  }, [transcription.nom, transcription.qn, distinguishRepeatedFolios]);

  const spreadPages = getSpreadPagesFromCanvasId(canvasId, transcription);

  return (
    <section className="mt-10">
      <h2 className="text-2xl text-branding-black font-['Helvetica Neue']">
        {locale === "vi"
          ? "Bản gõ lại và chuyển tự"
          : "Transcription and Translation"}
      </h2>
      <div className="mt-2 text-sm italic font-light font-['Helvetica Neue'] text-[#191919]">
        {locale === "vi" ? (
          <>
            Nếu có ý kiến đóng góp về bản gõ lại và chuyển tự của thủ bản này,
            vui lòng gửi về cho tác giả tại{" "}
            <a
              href="mailto:wilfred.nguyen@centre.edu"
              className="text-blue-600 hover:underline"
            >
              wilfred.nguyen@centre.edu
            </a>{" "}
            hoặc liên hệ cho chúng tôi tại{" "}
            <a
              href="mailto:info@digitizingvietnam.com"
              className="text-blue-600 hover:underline"
            >
              info@digitizingvietnam.com
            </a>
          </>
        ) : (
          <>
            If you have any feedback for the translation and transcription of
            this manuscript, please send them to the author at{" "}
            <a
              href="mailto:wilfred.nguyen@centre.edu"
              className="text-blue-600 hover:underline"
            >
              wilfred.nguyen@centre.edu
            </a>{" "}
            or contact us at{" "}
            <a
              href="mailto:info@digitizingvietnam.com"
              className="text-blue-600 hover:underline"
            >
              info@digitizingvietnam.com
            </a>
          </>
        )}
      </div>

      {isLoading ? (
        <div className="mt-4 text-base font-light font-['Helvetica Neue'] text-[#191919]">
          {locale === "vi" ? "Đang tải dữ liệu..." : "Loading transcription..."}
        </div>
      ) : !canvasId ? (
        <div className="mt-4 text-base font-light font-['Helvetica Neue'] text-[#191919]">
          {locale === "vi"
            ? "Chọn một trang trong Mirador để hiển thị phần bản gõ lại và chuyển tự."
            : "Select a canvas in Mirador to display the transcription and translation."}
        </div>
      ) : spreadPages.length === 0 ? (
        <p className="mt-4 text-sm text-gray-600 font-['Helvetica Neue']">
          {locale === "vi"
            ? "Không có dữ liệu cho trang này."
            : "No transcription data for this page."}
        </p>
      ) : (
        <div className="mt-6 grid grid-cols-1 xl:grid-cols-2 gap-6">
          {spreadPages.map((pageKey) => {
            const nomLines = nomByPage[pageKey] || [];
            const qnLines = qnByPage[pageKey] || [];
            const hasAnyContent = nomLines.length > 0 || qnLines.length > 0;

            return (
              <article
                key={pageKey}
                className="rounded-lg border border-gray-200 p-5 bg-white"
              >
                <h3 className="text-xl font-semibold text-branding-black">
                  {pageKey.split(":")[0]}
                </h3>

                {!hasAnyContent && (
                  <p className="mt-3 text-sm text-gray-600 font-['Helvetica Neue']">
                    {locale === "vi"
                      ? "Không có dữ liệu cho trang này."
                      : "No transcription data for this page."}
                  </p>
                )}

                {nomLines.length > 0 && (
                  <div className="mt-4">
                    <div className=" uppercase tracking-wide text-branding-brown font-semibold">
                      {locale === "vi" ? "Hán Nôm" : "Han Nom"}
                    </div>
                    <div className="mt-2 space-y-1 text-lg leading-relaxed">
                      {nomLines.map((line, index) => (
                        <LookupableHanNomText
                          key={`nom-${pageKey}-${index}`}
                          text={line}
                          className="mt-5 text-xl"
                        />
                      ))}
                    </div>
                  </div>
                )}

                {qnLines.length > 0 && (
                  <div className="mt-6">
                    <div className=" uppercase tracking-wide text-branding-brown font-semibold">
                      {locale === "vi" ? "Quốc Ngữ" : "Vietnamese"}
                    </div>
                    <div className="mt-2 space-y-1 text-base leading-relaxed font-light font-['Helvetica Neue']">
                      {qnLines.map((line, index) => (
                        <p key={`qn-${pageKey}-${index}`}>{line}</p>
                      ))}
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

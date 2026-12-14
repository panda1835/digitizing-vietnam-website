"use client";

import { useState, useCallback } from "react";
import { useTranslations } from "next-intl";
import { Search, Loader2, X, ExternalLink, ChevronDown } from "lucide-react";
import { Merriweather } from "next/font/google";
import { ScanLightbox } from "@/components/common/ScanLightbox";
import { TuDienEntryCard } from "./TuDienEntryCard";
import { TU_DIEN_ALPHABET, tuDienScanUrl } from "@/lib/dictionaries/tu-dien";
import { useTuDienBrowser } from "./useTuDienBrowser";

const merriweather = Merriweather({
  weight: ["300", "400", "700"],
  subsets: ["vietnamese"],
});

export function TuDienContent({ locale }: { locale: string }) {
  const t = useTranslations("Tools.folklore-studies.tu-dien");

  // Guide state
  const [isGuideOpen, setIsGuideOpen] = useState(true);

  const {
    searchQuery,
    searchLoading,
    letterLoading,
    selectedCategory,
    setSelectedCategory,
    selectedLetter,
    visibleCount,
    setVisibleCount,
    highlightedId,
    currentEntries,
    detailsMap,
    handleSearch,
    handleLetterClick,
    cancelHashLanding,
  } = useTuDienBrowser();

  // Lightbox state
  const [activeScanId, setActiveScanId] = useState<string | null>(null);
  const closeLightbox = useCallback(() => setActiveScanId(null), []);

  const focusClass =
    "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-branding-brown";

  return (
    <div className="w-full flex flex-col gap-8">
      {/* Instructions section (Collapsible Accordion) */}
      <section className="scroll-mt-32 w-full">
        <div className="bg-white/70 border border-branding-black/10 rounded-xl overflow-hidden">
          <button
            type="button"
            aria-expanded={isGuideOpen}
            aria-controls="dictionary-guide"
            onClick={() => setIsGuideOpen(!isGuideOpen)}
            className="w-full flex items-center justify-between gap-4 p-5 text-left hover:bg-branding-brown/5 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-branding-brown"
          >
            <span
              className={`${merriweather.className} text-lg text-branding-black`}
            >
              {t("instruction_guide_title")}
            </span>
            <ChevronDown
              className={`h-5 w-5 text-branding-brown transition-transform duration-200 ${
                isGuideOpen ? "transform rotate-180" : ""
              }`}
            />
          </button>

          {isGuideOpen && (
            <div
              id="dictionary-guide"
              className="border-t border-branding-black/10 p-5"
            >
              <div className="text-[15px] md:text-base text-branding-black font-normal leading-relaxed max-w-3xl space-y-3">
                <p>{t("instruction_intro")}</p>
                <ul className="list-disc pl-5 space-y-1.5">
                  <li
                    dangerouslySetInnerHTML={{
                      __html: t.raw("instruction_step1"),
                    }}
                  />
                  <li
                    dangerouslySetInnerHTML={{
                      __html: t.raw("instruction_step2"),
                    }}
                  />
                  <li
                    dangerouslySetInnerHTML={{
                      __html: t.raw("instruction_step3"),
                    }}
                  />
                </ul>
                <div className="pt-3 border-t border-branding-brown/10 mt-3 text-branding-black font-medium">
                  {t("embedding_search_prefix")}
                  <a
                    href="https://ca-dao.richardhoa.io.vn/search-page"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#956319] underline underline-offset-2 hover:text-branding-black inline-flex items-center gap-0.5"
                  >
                    {t("embedding_search_link_text")}
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                  .
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      <div className="flex flex-col gap-5 w-full">
        {/* Main header title for Search section */}
        <h2
          className={`${merriweather.className} text-2xl text-branding-black`}
        >
          {locale === "vi" ? "Tra cứu từ điển" : "Search the dictionary"}
        </h2>

        {/* Search Input and Category Dropdown */}
        <div className="flex flex-col md:flex-row gap-4 w-full items-stretch">
          {/* Category Dropdown */}
          <div className="relative w-full md:w-64 flex-shrink-0">
            <select
              aria-label={locale === "vi" ? "Phân loại" : "Category"}
              value={selectedCategory}
              onChange={(e) => {
                cancelHashLanding();
                setSelectedCategory(e.target.value);
                setVisibleCount(10);
              }}
              className="w-full h-12 bg-white border border-branding-black/20 text-sm text-branding-black pl-4 pr-10 rounded-lg focus:outline-none focus:border-branding-brown focus:ring-2 focus:ring-branding-brown/30 cursor-pointer appearance-none"
            >
              <option value="ALL">
                {locale === "vi" ? "Tất cả phân loại" : "All categories"}
              </option>
              <option value="CA DAO">
                {locale === "vi" ? "Ca dao" : "Folk verse"}
              </option>
              <option value="TỤC NGỮ">
                {locale === "vi" ? "Tục ngữ" : "Proverb"}
              </option>
              <option value="TỤC NGỮ HÁN VIỆT">
                {locale === "vi"
                  ? "Tục ngữ Hán Việt"
                  : "Sino-Vietnamese proverb"}
              </option>
              <option value="THÀNH NGỮ">
                {locale === "vi" ? "Thành ngữ" : "Idiom"}
              </option>
              <option value="THÀNH NGỮ HÁN VIỆT">
                {locale === "vi"
                  ? "Thành ngữ Hán Việt"
                  : "Sino-Vietnamese idiom"}
              </option>
            </select>
            <div className="absolute inset-y-0 right-3.5 flex items-center pointer-events-none text-branding-brown/70">
              <ChevronDown className="h-4 w-4" />
            </div>
          </div>

          {/* Search text input */}
          <div className="relative min-w-0 flex-1 flex items-center rounded-lg border border-branding-black/20 bg-white focus-within:border-branding-brown focus-within:ring-2 focus-within:ring-branding-brown/30">
            <input
              type="search"
              aria-label={
                locale === "vi"
                  ? "Tìm kiếm trong từ điển"
                  : "Search the dictionary"
              }
              value={searchQuery}
              onChange={(e) => handleSearch(e.target.value)}
              placeholder={
                locale === "vi"
                  ? "Tìm kiếm theo văn bản câu..."
                  : "Search by the text of an entry..."
              }
              className="w-full h-12 pl-4 pr-20 rounded-lg bg-transparent text-base text-branding-black placeholder:text-branding-black/60 focus:outline-none [&::-webkit-search-cancel-button]:appearance-none"
            />
            <div className="absolute right-4 flex items-center gap-2">
              {searchLoading && (
                <Loader2 className="animate-spin h-5 w-5 text-branding-brown" />
              )}
              {searchQuery && (
                <button
                  type="button"
                  aria-label={locale === "vi" ? "Xóa tìm kiếm" : "Clear search"}
                  onClick={() => handleSearch("")}
                  className={`flex h-10 w-10 items-center justify-center rounded-md text-branding-black/60 hover:text-[#956319] ${focusClass}`}
                >
                  <X className="h-5 w-5" />
                </button>
              )}
              {!searchQuery && (
                <Search className="text-branding-black/60 h-5 w-5" />
              )}
            </div>
          </div>
        </div>

        {/* Alphabet browsing */}
        <div
          role="group"
          aria-label={
            locale === "vi" ? "Duyệt theo chữ cái" : "Browse by letter"
          }
          className="w-full flex flex-wrap gap-2 py-4 border-y border-branding-black/10"
        >
          {TU_DIEN_ALPHABET.map((letter) => {
            const isActive = selectedLetter === letter && !searchQuery;
            return (
              <button
                key={letter}
                type="button"
                aria-pressed={isActive}
                onClick={() => handleLetterClick(letter)}
                className={`h-11 w-11 flex items-center justify-center text-sm font-medium rounded-lg border transition-colors ${focusClass} ${
                  isActive
                    ? "bg-[#956319] text-white border-[#956319]"
                    : "bg-white/70 border-branding-black/15 text-branding-black hover:border-branding-brown hover:bg-branding-brown/5 hover:text-[#956319]"
                }`}
              >
                {letter}
              </button>
            );
          })}
        </div>

        {/* Dynamic Results Stack */}
        <div
          aria-busy={letterLoading || searchLoading}
          className="w-full flex flex-col gap-5"
        >
          {((letterLoading && !searchQuery) || searchLoading) && (
            <div className="flex flex-col items-center justify-center py-20 w-full">
              <Loader2 className="animate-spin h-10 w-10 text-branding-brown mb-2" />
              <span className="text-sm text-branding-black/65">
                {locale === "vi" ? "Đang tải dữ liệu..." : "Loading data..."}
              </span>
            </div>
          )}

          {/* Entries Loop */}
          {!letterLoading &&
            !searchLoading &&
            currentEntries.slice(0, visibleCount).map((entry) => {
              // Resolve full details object (since index list doesn't have explanations)
              const detail = entry.explanation ? entry : detailsMap[entry.id];

              return (
                <TuDienEntryCard
                  key={entry.id}
                  id={entry.id}
                  poem={entry.poem}
                  category={detail?.category || entry.category}
                  explanation={detail ? detail.explanation ?? "" : undefined}
                  locale={locale}
                  highlighted={entry.id === highlightedId}
                  onOpenScan={setActiveScanId}
                />
              );
            })}

          {/* Load More Trigger */}
          {!letterLoading &&
            !searchLoading &&
            currentEntries.length > visibleCount && (
              <div className="flex justify-center mt-6">
                <button
                  onClick={() => setVisibleCount((prev) => prev + 15)}
                  type="button"
                  className={`px-6 py-3 bg-[#956319] text-white text-sm font-bold rounded-lg hover:bg-[#805516] transition-colors ${focusClass}`}
                >
                  {locale === "vi" ? "Xem thêm" : "Load More"}
                </button>
              </div>
            )}

          {/* Empty Search State */}
          {!letterLoading && !searchLoading && currentEntries.length === 0 && (
            <div className="text-center py-20 text-branding-black/65 bg-white/70 border border-branding-black/10 rounded-xl p-8">
              {locale === "vi"
                ? "Không tìm thấy dữ liệu phù hợp với bộ lọc và tìm kiếm."
                : "No entries match your filters and search."}
            </div>
          )}
        </div>
      </div>

      {/* Enlarged original scan */}
      {activeScanId && (
        <ScanLightbox
          src={tuDienScanUrl(activeScanId)}
          alt={locale === "vi" ? "Bản quét phóng to" : "Enlarged scan"}
          onClose={closeLightbox}
        />
      )}
    </div>
  );
}

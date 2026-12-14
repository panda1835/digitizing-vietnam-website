"use client";
import { useCallback, useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ArrowLeft, Loader2, Search, SlidersHorizontal, X } from "lucide-react";
import { Merriweather } from "next/font/google";
import { Link } from "@/i18n/routing";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { ScanLightbox } from "@/components/common/ScanLightbox";
import { tuDienScanUrl } from "@/lib/dictionaries/tu-dien";
import { ProverbCard } from "./ProverbCard";
import { EntryModal } from "./EntryModal";
import { FilterPanel } from "./FilterPanel";
import { ALL_LETTERS } from "./filters";
import { useProverbFilters } from "./useProverbFilters";
import { useProverbBrowser } from "./useProverbBrowser";
import { useEntryNavigation } from "./useEntryNavigation";
import { INTRO_PATH, ProverbEntry, entryImageUrl } from "./data";
const merriweather = Merriweather({
  weight: ["300", "400", "700"],
  subsets: ["vietnamese"],
});
const focusClass =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-branding-brown";
const PAGE_SIZE = 10;

export function TraCuuContent() {
  const t = useTranslations("Tools.folklore-studies.kho-tang");
  const locale = useLocale();
  const { filters, setFilters, queryInput, setQueryInput } =
    useProverbFilters();
  const {
    sources,
    topics,
    topic,
    results,
    sourceCounts,
    loadError,
    searchLoading,
  } = useProverbBrowser(filters);
  const { modalStack, pushModal, openModal, backModal, closeModal } =
    useEntryNavigation();
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [lightbox, setLightbox] = useState<{
    src: string;
    alt: string;
    errorText: string;
  } | null>(null);
  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [filters]);

  const openEntryImage = useCallback(
    (entry: ProverbEntry) =>
      setLightbox({
        src: entryImageUrl(entry.image),
        alt: entry.name,
        errorText: t("no-image"),
      }),
    [t]
  );
  const openTuDienScan = useCallback(
    (id: string) =>
      setLightbox({
        src: tuDienScanUrl(id),
        alt: t("tu-dien-scan"),
        errorText: t("tu-dien-no-scan"),
      }),
    [t]
  );
  const closeLightbox = useCallback(() => setLightbox(null), []);

  const chips: { key: string; label: string; remove: () => void }[] = [];
  if (filters.topic)
    chips.push({
      key: "cd",
      label: `${t("topic")}: ${
        topic ? `${topic.id} ${topic.title}` : filters.topic
      }`,
      remove: () => setFilters({ topic: "", letter: "" }),
    });
  if (filters.topic && filters.letter)
    chips.push({
      key: "l",
      label: `${t("letter")}: ${filters.letter}`,
      remove: () => setFilters({ letter: "" }),
    });
  if (filters.query)
    chips.push({
      key: "q",
      label: `“${filters.query}”`,
      remove: () => setFilters({ query: "" }),
    });
  for (const s of filters.sources)
    chips.push({
      key: `src-${s}`,
      label: `${t("source")}: ${s}`,
      remove: () =>
        setFilters({ sources: filters.sources.filter((x) => x !== s) }),
    });
  for (const f of filters.flags)
    chips.push({
      key: `f-${f}`,
      label: `${t("has")}: ${t(`has-${f}`)}`,
      remove: () => setFilters({ flags: filters.flags.filter((x) => x !== f) }),
    });

  const filterPanel = (
    <FilterPanel
      filters={filters}
      setFilters={setFilters}
      sourceCounts={sourceCounts}
      sources={sources}
      topics={topics}
      topic={topic}
    />
  );

  const loading = results === null && !loadError;

  return (
    <div className="w-full flex flex-col gap-6">
      <div className="flex justify-start">
        <Link
          href={INTRO_PATH}
          className={`inline-flex items-center gap-2 px-6 py-3 bg-[#956319] text-white text-sm font-bold rounded-lg hover:bg-[#805516] transition-colors ${focusClass}`}
        >
          <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden />
          {t("back-to-intro")}
        </Link>
      </div>

      <div className="flex flex-col lg:flex-row gap-6 xl:gap-8 items-start">
        {/* Sidebar on desktop */}
        <aside className="hidden lg:block w-64 flex-shrink-0 sticky top-24 max-h-[calc(100vh-7rem)] overflow-y-auto pr-2">
          {filterPanel}
        </aside>

        <div className="flex-1 min-w-0 w-full flex flex-col gap-4">
          {/* Search text input */}
          <div className="relative flex items-center rounded-lg border border-branding-black/20 bg-white focus-within:border-branding-brown focus-within:ring-2 focus-within:ring-branding-brown/30">
            <input
              type="search"
              aria-label={t("search-placeholder")}
              value={queryInput}
              onChange={(e) => setQueryInput(e.target.value)}
              placeholder={t("search-placeholder")}
              className="w-full h-12 pl-4 pr-20 rounded-lg bg-transparent text-base text-branding-black placeholder:text-branding-black/60 focus:outline-none [&::-webkit-search-cancel-button]:appearance-none"
            />
            <div className="absolute right-4 flex items-center gap-2">
              {searchLoading && (
                <Loader2
                  className="animate-spin h-5 w-5 text-branding-brown"
                  aria-hidden
                />
              )}
              {queryInput ? (
                <button
                  type="button"
                  onClick={() => {
                    setQueryInput("");
                    setFilters({ query: "" });
                  }}
                  className={`flex h-10 w-10 items-center justify-center rounded-md text-branding-black/60 hover:text-[#956319] ${focusClass}`}
                  aria-label={t("clear-search")}
                >
                  <X className="h-5 w-5" aria-hidden />
                </button>
              ) : (
                <Search
                  className="text-branding-black/60 h-5 w-5"
                  aria-hidden
                />
              )}
            </div>
          </div>

          {/* Filter drawer on phones */}
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className={`lg:hidden self-start inline-flex items-center gap-2 px-4 py-2.5 bg-white border border-branding-black/20 rounded-lg text-sm font-medium text-branding-black hover:bg-branding-brown/5 ${focusClass}`}
          >
            <SlidersHorizontal
              className="h-4 w-4 text-branding-brown"
              aria-hidden
            />
            {t("filters")}
            {chips.length > 0 && ` (${chips.length})`}
          </button>
          <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
            <SheetContent
              side="bottom"
              className="max-h-[85dvh] overflow-y-auto rounded-t-2xl bg-white"
            >
              <SheetTitle
                className={`${merriweather.className} mb-5 text-xl text-branding-black`}
              >
                {t("filters")}
              </SheetTitle>
              {filterPanel}
            </SheetContent>
          </Sheet>

          {/* Count and active filters */}
          <div
            aria-live="polite"
            className="flex flex-wrap items-center gap-2 text-sm"
          >
            {results && (
              <span className="font-semibold text-branding-black mr-1">
                {filters.letter && (filters.topic || !filters.query)
                  ? `${
                      filters.letter === ALL_LETTERS
                        ? t("all-letters")
                        : filters.letter
                    } · `
                  : ""}
                {t("count", { count: results.length.toLocaleString(locale) })}
              </span>
            )}
            {chips.map((chip) => (
              <button
                type="button"
                key={chip.key}
                onClick={chip.remove}
                className={`inline-flex items-center gap-1 pl-3 pr-2 py-1.5 rounded-md bg-branding-brown/10 text-[#805516] hover:bg-branding-brown/20 ${focusClass}`}
              >
                <span className="sr-only">{t("remove-filter")}: </span>
                {chip.label}
                <X className="h-3.5 w-3.5" aria-hidden />
              </button>
            ))}
            {chips.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setQueryInput("");
                  setFilters({
                    topic: "",
                    letter: filters.topic ? "" : filters.letter,
                    query: "",
                    sources: [],
                    flags: [],
                  });
                }}
                className={`text-branding-black/65 underline underline-offset-2 hover:text-[#956319] ${focusClass}`}
              >
                {t("clear-all")}
              </button>
            )}
          </div>

          {topic?.note && (
            <p className="text-sm leading-relaxed text-branding-black/75 bg-branding-brown/5 border border-branding-brown/20 rounded-lg px-4 py-3">
              {topic.note}
            </p>
          )}

          {loading && (
            <div
              role="status"
              className="flex flex-col items-center justify-center py-20 w-full"
            >
              <Loader2
                className="animate-spin h-10 w-10 text-branding-brown mb-2"
                aria-hidden
              />
              <span className="text-sm text-branding-black/65">
                {t("loading")}
              </span>
            </div>
          )}

          {results?.slice(0, visibleCount).map((entry, i) => (
            <ProverbCard
              key={`${entry.anchor}-${i}`}
              entry={entry}
              sources={sources}
              onSeeAlso={openModal}
              onTuDien={openModal}
              onOpenImage={openEntryImage}
            />
          ))}

          {results && results.length > visibleCount && (
            <div className="flex justify-center mt-2">
              <button
                type="button"
                onClick={() => setVisibleCount((n) => n + PAGE_SIZE)}
                className={`px-6 py-3 bg-[#956319] text-white text-sm font-bold rounded-lg hover:bg-[#805516] transition-colors ${focusClass}`}
              >
                {t("load-more")}
              </button>
            </div>
          )}

          {(loadError || results?.length === 0) && (
            <div className="text-center py-20 text-branding-black/65 bg-white/70 border border-branding-black/10 rounded-xl p-8">
              {t("empty")}
            </div>
          )}
        </div>
      </div>

      <EntryModal
        stack={modalStack}
        sources={sources}
        onPush={pushModal}
        onBack={backModal}
        onClose={closeModal}
        onOpenImage={openEntryImage}
        onOpenTuDienScan={openTuDienScan}
        lightboxOpen={lightbox !== null}
      />

      {lightbox && (
        <ScanLightbox
          src={lightbox.src}
          alt={lightbox.alt}
          errorText={lightbox.errorText}
          onClose={closeLightbox}
        />
      )}
    </div>
  );
}

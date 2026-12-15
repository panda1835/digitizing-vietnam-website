"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Merriweather } from "next/font/google";
import { TopicPicker } from "./TopicPicker";
import { Filters, FLAGS, ALL_LETTERS } from "./filters";
import {
  Sources,
  ChuDe,
  TieuChuDe,
  ALPHABET,
  AVAILABLE_LETTERS,
  foldDiacritics,
  letterOfAnchor,
} from "./data";
const merriweather = Merriweather({
  weight: ["300", "400", "700"],
  subsets: ["vietnamese"],
});
const focusClass =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-branding-brown";

function FacetHeading({ children }: { children: React.ReactNode }) {
  return (
    <h2
      className={`${merriweather.className} text-base text-branding-black mb-3`}
    >
      {children}
    </h2>
  );
}

export function FilterPanel({
  filters,
  setFilters,
  sourceCounts,
  sources,
  topics,
  topic,
}: {
  filters: Filters;
  setFilters: (
    patch: Partial<Filters>,
    options?: { replace?: boolean }
  ) => void;
  sourceCounts: [string, number][];
  sources: Sources;
  topics: ChuDe[];
  topic: TieuChuDe | null;
}) {
  const t = useTranslations("Tools.folklore-studies.kho-tang");
  const [sourceFilter, setSourceFilter] = useState("");

  const shownSources = sourceCounts.filter(([abbr]) => {
    const needle = foldDiacritics(sourceFilter.trim());
    return (
      !needle ||
      foldDiacritics(abbr).includes(needle) ||
      foldDiacritics(sources[abbr]?.title ?? "").includes(needle)
    );
  });

  const inputClass =
    "w-full h-11 mb-3 px-3 text-sm text-branding-black placeholder:text-branding-black/60 bg-white border border-branding-black/20 rounded-lg focus:outline-none focus:border-branding-brown focus:ring-2 focus:ring-branding-brown/30";

  // Within a Tiểu chủ đề, a letter is optional and only its own letters apply.
  const topicLetters = topic
    ? new Set(topic.entries.map(letterOfAnchor))
    : null;
  // "Tất cả" browses every letter; within a Tiểu chủ đề it is the no-letter state.
  const allActive = topic
    ? !filters.letter
    : filters.letter === ALL_LETTERS && !filters.query;

  return (
    <div className="flex flex-col gap-7">
      <section>
        <FacetHeading>{t("letter")}</FacetHeading>
        <div
          role="group"
          aria-label={t("letter")}
          className="grid grid-cols-5 gap-1.5"
        >
          <button
            type="button"
            aria-pressed={allActive}
            onClick={() =>
              topic
                ? setFilters({ letter: "" })
                : setFilters({ letter: ALL_LETTERS, query: "" })
            }
            className={`h-11 flex items-center justify-center text-xs font-medium whitespace-nowrap rounded-lg border transition-colors ${focusClass} ${
              allActive
                ? "bg-[#956319] text-white border-[#956319]"
                : "bg-white/70 border-branding-black/15 text-branding-black hover:border-branding-brown hover:bg-branding-brown/5 hover:text-[#956319]"
            }`}
          >
            {t("all-letters")}
          </button>
          {ALPHABET.map((letter) => {
            const available = topicLetters
              ? topicLetters.has(letter)
              : AVAILABLE_LETTERS.includes(letter);
            const active =
              filters.letter === letter && (!!topic || !filters.query);
            return (
              <button
                type="button"
                key={letter}
                disabled={!available}
                aria-pressed={active}
                title={
                  available
                    ? undefined
                    : topicLetters
                    ? t("not-in-topic")
                    : t("not-digitized")
                }
                onClick={() =>
                  topic
                    ? setFilters({ letter: active ? "" : letter })
                    : setFilters({ letter, query: "" })
                }
                className={`h-11 flex items-center justify-center text-sm font-medium rounded-lg border transition-colors ${focusClass} ${
                  active
                    ? "bg-[#956319] text-white border-[#956319]"
                    : available
                    ? "bg-white/70 border-branding-black/15 text-branding-black hover:border-branding-brown hover:bg-branding-brown/5 hover:text-[#956319]"
                    : "bg-branding-black/[0.02] border-dashed border-branding-black/10 text-branding-black/30 cursor-not-allowed"
                }`}
              >
                {letter}
              </button>
            );
          })}
        </div>
      </section>

      {topics.length > 0 && (
        <section>
          <FacetHeading>{t("topic")}</FacetHeading>
          <TopicPicker
            topics={topics}
            selected={topic}
            onSelect={(id) => setFilters({ topic: id, letter: "" })}
          />
        </section>
      )}

      <section>
        <FacetHeading>{t("has")}</FacetHeading>
        <div className="flex flex-col gap-0.5">
          {FLAGS.map((flag) => {
            const checked = filters.flags.includes(flag);
            return (
              <label
                key={flag}
                className="flex items-center gap-2 px-1.5 py-2 rounded-md text-sm cursor-pointer hover:bg-branding-brown/5"
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() =>
                    setFilters({
                      flags: checked
                        ? filters.flags.filter((f) => f !== flag)
                        : [...filters.flags, flag],
                    })
                  }
                  className="h-4 w-4 accent-[#956319] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-branding-brown"
                />
                {t(`has-${flag}`)}
              </label>
            );
          })}
        </div>
      </section>

      <section>
        <FacetHeading>{t("source")}</FacetHeading>
        <input
          aria-label={t("source-search")}
          value={sourceFilter}
          onChange={(e) => setSourceFilter(e.target.value)}
          placeholder={t("source-search")}
          className={inputClass}
        />
        <div className="flex flex-col gap-0.5">
          {shownSources.map(([abbr, count]) => {
            const checked = filters.sources.includes(abbr);
            return (
              <label
                key={abbr}
                className="flex items-start gap-2 px-1.5 py-2 rounded-md text-sm cursor-pointer hover:bg-branding-brown/5"
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() =>
                    setFilters({
                      sources: checked
                        ? filters.sources.filter((s) => s !== abbr)
                        : [...filters.sources, abbr],
                    })
                  }
                  className="mt-0.5 h-4 w-4 shrink-0 accent-[#956319] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-branding-brown"
                />
                <span className="flex-1 min-w-0">
                  <span className="font-semibold">{abbr}</span>
                  {sources[abbr] && (
                    <span className="block text-xs text-branding-black/65 leading-relaxed line-clamp-2">
                      {sources[abbr].title}
                    </span>
                  )}
                </span>
                <span className="text-xs text-branding-black/65 mt-0.5 tabular-nums">
                  {count}
                </span>
              </label>
            );
          })}
        </div>
      </section>
    </div>
  );
}

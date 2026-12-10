"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import Image from "next/image";
import { Link } from "@/i18n/routing";
import type { HanNomManifestEntry } from "../_data";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { normalizeSearchText } from "@/lib/utils";

interface HanNomCollectionItemViewProps {
  items: Array<HanNomManifestEntry & { pagodas?: string[] }>;
  pageSize?: number;
  initialPage?: number;
  collectionSlug?: string;
  showPagodaFilter?: boolean;
}

const FILTER_KEYS = [
  { key: "pagodas", param: "pagoda" },
  { key: "names", param: "name" },
  { key: "formats", param: "format" },
  { key: "languages", param: "lang" },
] as const;

type FilterKey = typeof FILTER_KEYS[number]["key"];
type FilterOptions = Record<FilterKey, { name: string; count: number }[]>;
type BrowseItem = HanNomCollectionItemViewProps["items"][number];

const STANDARD_FILTERS = FILTER_KEYS.filter(({ key }) => key !== "pagodas");
const EMPTY_FILTERS: Record<FilterKey, string[]> = {
  pagodas: [],
  names: [],
  formats: [],
  languages: [],
};

const PAGE_SIZE_DEFAULT = 20;

const matchesSearchQuery = (
  item: HanNomManifestEntry,
  normalizedQuery: string
) => {
  if (!normalizedQuery) return true;

  if (normalizeSearchText(item.title).includes(normalizedQuery)) return true;

  return item.otherTitles.some((otherTitle) =>
    normalizeSearchText(otherTitle).includes(normalizedQuery)
  );
};

const HanNomCollectionItemView = ({
  items,
  pageSize = PAGE_SIZE_DEFAULT,
  initialPage = 1,
  collectionSlug = "han-nom-collection",
  showPagodaFilter = false,
}: HanNomCollectionItemViewProps) => {
  const t = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const filters: ReadonlyArray<typeof FILTER_KEYS[number]> = showPagodaFilter
    ? FILTER_KEYS
    : STANDARD_FILTERS;

  const getInitialPage = () => {
    const pageFromUrl = Number.parseInt(searchParams.get("page") || "", 10);
    if (!Number.isNaN(pageFromUrl) && pageFromUrl > 0) return pageFromUrl;
    return Math.max(1, initialPage);
  };

  const [titleQuery, setTitleQuery] = useState(
    () => searchParams.get("q") || ""
  );
  const [selectedFilters, setSelectedFilters] = useState<
    Record<FilterKey, string[]>
  >(() => {
    const selections = { ...EMPTY_FILTERS };
    for (const { key, param } of filters)
      selections[key] = searchParams.getAll(param);
    return selections;
  });
  const [showAllOptions, setShowAllOptions] = useState<
    Record<FilterKey, boolean>
  >({
    pagodas: false,
    names: false,
    formats: false,
    languages: false,
  });
  const [fromYear, setFromYear] = useState(
    () => searchParams.get("from") || ""
  );
  const [toYear, setToYear] = useState(() => searchParams.get("to") || "");
  const [currentPage, setCurrentPage] = useState(getInitialPage);
  const normalizedQuery = normalizeSearchText(titleQuery);

  const parsedFromYear = Number.parseInt(fromYear, 10);
  const parsedToYear = Number.parseInt(toYear, 10);
  const hasFromYear = Number.isFinite(parsedFromYear);
  const hasToYear = Number.isFinite(parsedToYear);

  const matchesDateRange = useCallback(
    (item: HanNomManifestEntry) => {
      if (!hasFromYear && !hasToYear) return true;

      const itemStart = item.yearStart ?? item.yearEnd;
      const itemEnd = item.yearEnd ?? item.yearStart;
      if (itemStart === null || itemEnd === null) return false;

      if (hasFromYear && itemEnd < parsedFromYear) return false;
      if (hasToYear && itemStart > parsedToYear) return false;
      return true;
    },
    [hasFromYear, hasToYear, parsedFromYear, parsedToYear]
  );

  const matchesFacetFilters = useCallback(
    (item: BrowseItem, excludedFilter?: FilterKey) => {
      return filters.every(({ key }) => {
        if (key === excludedFilter) return true;
        if (selectedFilters[key].length === 0) return true;

        return (item[key] ?? []).some((value) =>
          selectedFilters[key].includes(value)
        );
      });
    },
    [filters, selectedFilters]
  );

  const filteredItems = useMemo(
    () =>
      items.filter((item) => {
        if (!matchesSearchQuery(item, normalizedQuery)) return false;

        if (!matchesDateRange(item)) return false;
        return matchesFacetFilters(item);
      }),
    [items, normalizedQuery, matchesDateRange, matchesFacetFilters]
  );

  const optionCountsByKey = useMemo(() => {
    return filters.reduce<FilterOptions>(
      (acc, filter) => {
        const counts = new Map(
          selectedFilters[filter.key].map((value) => [value, 0])
        );

        items.forEach((item) => {
          if (!matchesSearchQuery(item, normalizedQuery)) return;
          if (!matchesDateRange(item)) return;
          if (!matchesFacetFilters(item, filter.key)) return;

          (item[filter.key] ?? []).forEach((value) => {
            counts.set(value, (counts.get(value) || 0) + 1);
          });
        });

        acc[filter.key] = Array.from(counts.entries())
          .map(([name, count]) => ({ name, count }))
          .sort((a, b) => a.name.localeCompare(b.name));
        return acc;
      },
      {
        pagodas: [],
        names: [],
        formats: [],
        languages: [],
      }
    );
  }, [
    filters,
    items,
    normalizedQuery,
    matchesDateRange,
    matchesFacetFilters,
    selectedFilters,
  ]);

  const totalItems = filteredItems.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const currentItems = filteredItems.slice(
    (safeCurrentPage - 1) * pageSize,
    safeCurrentPage * pageSize
  );

  const toggleFilterValue = (
    key: FilterKey,
    value: string,
    checked: boolean
  ) => {
    setCurrentPage(1);
    setSelectedFilters((prev) => {
      const existing = prev[key];
      const updated = checked
        ? [...existing, value]
        : existing.filter((item) => item !== value);
      return { ...prev, [key]: updated };
    });
  };

  const clearAllFilters = () => {
    setTitleQuery("");
    setSelectedFilters(EMPTY_FILTERS);
    setCurrentPage(1);
    setFromYear("");
    setToYear("");
    setShowAllOptions({
      pagodas: false,
      names: false,
      formats: false,
      languages: false,
    });
  };

  useEffect(() => {
    const params = new URLSearchParams();
    const trimmedQuery = titleQuery.trim();

    if (trimmedQuery) params.set("q", trimmedQuery);
    for (const { key, param } of filters) {
      selectedFilters[key].forEach((value) => params.append(param, value));
    }
    if (fromYear) params.set("from", fromYear);
    if (toYear) params.set("to", toYear);
    if (safeCurrentPage > 1) params.set("page", String(safeCurrentPage));

    const nextUrl = params.toString() ? `${pathname}?${params}` : pathname;
    router.replace(nextUrl, { scroll: false });
  }, [
    filters,
    titleQuery,
    selectedFilters,
    fromYear,
    toYear,
    safeCurrentPage,
    pathname,
    router,
  ]);

  return (
    <div className="flex flex-col w-full items-center">
      <div className="flex-col mb-20 w-full">
        <div className="mt-10 flex flex-col lg:flex-row gap-8">
          <aside className="lg:w-72 shrink-0 bg-gray-100 p-4 rounded-md h-fit">
            <div className="font-['Helvetica Neue'] text-xl text-branding-black">
              {t("Filter.refine-your-search")}
            </div>
            <div className="mt-4">
              <Input
                value={titleQuery}
                onChange={(event) => {
                  setTitleQuery(event.target.value);
                  setCurrentPage(1);
                }}
                placeholder={t("Filter.search-title-placeholder")}
                aria-label={t("Filter.search-title-label")}
              />
            </div>

            <div className="mt-4">
              {filters.map((filter) => {
                const options = optionCountsByKey[filter.key];
                const label =
                  filter.key === "pagodas"
                    ? locale === "vi"
                      ? "Chùa"
                      : "Pagoda"
                    : t(`Filter.category.${filter.key}`);
                const isNameFilter = filter.key === "names";
                const visibleOptions =
                  isNameFilter || showAllOptions[filter.key]
                    ? options
                    : options.slice(0, 10);

                return (
                  <div key={filter.key} className="mt-6">
                    <div className="font-['Helvetica Neue'] text-lg text-branding-black">
                      {label}
                    </div>
                    <div className="mt-3 space-y-2 max-h-72 overflow-auto pr-1">
                      {visibleOptions.map((option) => (
                        <div
                          key={`${filter.key}-${option.name}`}
                          className="flex items-center justify-between gap-2"
                        >
                          <label
                            htmlFor={`${filter.key}-${option.name}`}
                            className="flex items-center gap-2 text-sm cursor-pointer"
                          >
                            <Checkbox
                              id={`${filter.key}-${option.name}`}
                              checked={selectedFilters[filter.key].includes(
                                option.name
                              )}
                              onCheckedChange={(checked) =>
                                toggleFilterValue(
                                  filter.key,
                                  option.name,
                                  Boolean(checked)
                                )
                              }
                            />
                            <span>{option.name}</span>
                          </label>
                          <span className="text-sm text-gray-600">
                            {option.count}
                          </span>
                        </div>
                      ))}
                    </div>
                    {!isNameFilter && options.length > 10 && (
                      <Button
                        variant="link"
                        className="mt-2 p-0 h-auto text-branding-brown"
                        onClick={() =>
                          setShowAllOptions((prev) => ({
                            ...prev,
                            [filter.key]: !prev[filter.key],
                          }))
                        }
                      >
                        {showAllOptions[filter.key] ? "less" : "more »"}
                      </Button>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="mt-6">
              <div className="font-['Helvetica Neue'] text-lg text-branding-black">
                {t("Filter.year-range")}
              </div>
              <div className="mt-3 flex items-center gap-2">
                <Input
                  className="flex-1"
                  value={fromYear}
                  onChange={(event) => {
                    setFromYear(
                      event.target.value.replace(/[^\d]/g, "").slice(0, 4)
                    );
                    setCurrentPage(1);
                  }}
                  placeholder={t("Filter.year-placeholder")}
                  inputMode="numeric"
                />
                <span className="text-branding-black">-</span>
                <Input
                  className="flex-1"
                  value={toYear}
                  onChange={(event) => {
                    setToYear(
                      event.target.value.replace(/[^\d]/g, "").slice(0, 4)
                    );
                    setCurrentPage(1);
                  }}
                  placeholder={t("Filter.year-placeholder")}
                  inputMode="numeric"
                />
              </div>
            </div>

            <Button
              variant="outline"
              className="mt-4 w-full"
              onClick={clearAllFilters}
            >
              {t("Filter.clear-filters")}
            </Button>
          </aside>

          <div className="flex-1">
            <div
              id={`${collectionSlug}-list`}
              className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-8 gap-y-12"
            >
              {currentItems.map((item) => (
                <div key={item.itemId}>
                  <Link
                    href={`/our-collections/${collectionSlug}/${item.itemId}`}
                  >
                    {item.thumbnailUrl && (
                      <Image
                        unoptimized
                        src={item.thumbnailUrl}
                        alt={item.title}
                        width={256}
                        height={228}
                        className="object-cover rounded w-full h-40"
                      />
                    )}
                  </Link>
                  <Link
                    href={`/our-collections/${collectionSlug}/${item.itemId}`}
                  >
                    <div
                      className={`font-['Helvetica Neue'] font-medium text-branding-black text-xl mt-[12px] hover:text-branding-brown hover:underline`}
                    >
                      {item.title}
                    </div>
                  </Link>
                  {item.otherTitles[0] && (
                    <div className="text-sm text-[#777777] mt-2">
                      {item.otherTitles[0]}
                    </div>
                  )}
                  {item.pagodas?.length ? (
                    <div className="mt-2 text-sm text-gray-600">
                      {item.pagodas.join(", ")}
                    </div>
                  ) : null}
                </div>
              ))}
            </div>

            {currentItems.length === 0 && (
              <div className="text-branding-black mt-8">
                {t("Filter.no-items-match")}
              </div>
            )}

            <div className="mt-12 flex flex-col items-center gap-4">
              <p className="text-sm font-light font-['Helvetica Neue'] text-branding-black">
                {totalItems} {t("Collection.result")}
              </p>
              <div className="flex items-center gap-3">
                <Button
                  variant="outline"
                  disabled={safeCurrentPage <= 1}
                  onClick={() =>
                    setCurrentPage((prev) => Math.max(1, prev - 1))
                  }
                >
                  {t("Button.previous")}
                </Button>
                <span className="text-sm font-light font-['Helvetica Neue'] text-branding-black min-w-16 text-center">
                  {safeCurrentPage} / {totalPages}
                </span>
                <Button
                  variant="outline"
                  disabled={safeCurrentPage >= totalPages}
                  onClick={() =>
                    setCurrentPage((prev) => Math.min(totalPages, prev + 1))
                  }
                >
                  {t("Button.next")}
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default HanNomCollectionItemView;

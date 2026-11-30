"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Filters, parseFilters, serializeFilters } from "./filters";

export function useProverbFilters() {
  const searchParams = useSearchParams();
  const filters = useMemo(
    () => parseFilters(new URLSearchParams(searchParams.toString())),
    [searchParams]
  );

  const setFilters = useCallback(
    (patch: Partial<Filters>, { replace = false } = {}) => {
      const next = serializeFilters({ ...filters, ...patch });
      const url = `${window.location.pathname}?${next}${window.location.hash}`;
      if (replace) window.history.replaceState(null, "", url);
      else window.history.pushState(null, "", url);
    },
    [filters]
  );

  const [queryInput, setQueryInput] = useState(filters.query);
  // Keep the box in step with the URL when back/forward changes the query.
  useEffect(() => {
    setQueryInput(filters.query);
  }, [filters.query]);

  useEffect(() => {
    if (queryInput === filters.query) return;
    const timer = setTimeout(
      () => setFilters({ query: queryInput.trim() }, { replace: true }),
      250
    );
    return () => clearTimeout(timer);
  }, [queryInput, filters.query, setFilters]);

  return { filters, setFilters, queryInput, setQueryInput };
}

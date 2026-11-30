"use client";
import { useEffect, useMemo, useState } from "react";
import MiniSearch from "minisearch";
import { Filters, ALL_LETTERS, matchesFacets } from "./filters";
import {
  ProverbEntry,
  Sources,
  ChuDe,
  fetchSources,
  fetchTopics,
  fetchLetter,
  fetchAllLetters,
  letterOfAnchor,
  foldDiacritics,
} from "./data";

function buildSearch(entries: ProverbEntry[]): MiniSearch {
  const ms = new MiniSearch({
    fields: ["proverb", "variants", "notes"],
    processTerm: (term) => foldDiacritics(term),
    searchOptions: { prefix: true, combineWith: "AND", boost: { proverb: 2 } },
  });
  ms.addAll(
    entries.map((e, id) => ({
      id,
      proverb: e.proverb,
      variants: e.variants
        .map((v) => v.text.map((r) => r.text).join(""))
        .join(" "),
      notes: e.notes.map((n) => n.map((r) => r.text).join("")).join(" "),
    }))
  );
  return ms;
}

export function useProverbBrowser(filters: Filters) {
  const [sources, setSources] = useState<Sources>({});
  const [letterEntries, setLetterEntries] = useState<ProverbEntry[] | null>(
    null
  );
  const [topics, setTopics] = useState<ChuDe[]>([]);
  // The chosen Tiểu chủ đề's entries in book order, tagged with its id so a
  // stale list is never shown for a newly chosen one.
  const [topicEntries, setTopicEntries] = useState<{
    id: string;
    entries: ProverbEntry[];
  } | null>(null);
  const [loadError, setLoadError] = useState(false);

  // Search data is built on demand and shared by the active filters.
  const [search, setSearch] = useState<{
    entries: ProverbEntry[];
    ms: MiniSearch;
  } | null>(null);
  const [searchLoading, setSearchLoading] = useState(false);

  useEffect(() => {
    fetchSources()
      .then(setSources)
      .catch(() => setLoadError(true));
  }, []);

  useEffect(() => {
    fetchTopics()
      .then(setTopics)
      .catch(() => setLoadError(true));
  }, []);

  const topic = useMemo(
    () =>
      topics
        .flatMap((chuDe) => chuDe.subtopics)
        .find((tieuChuDe) => tieuChuDe.id === filters.topic) ?? null,
    [topics, filters.topic]
  );

  // A Tiểu chủ đề downloads only the letters its entries are under.
  useEffect(() => {
    if (!topic) return;
    let cancelled = false;
    const letters = Array.from(new Set(topic.entries.map(letterOfAnchor)));
    Promise.all(letters.map(fetchLetter))
      .then((lists) => {
        if (cancelled) return;
        const byAnchor = new Map(lists.flat().map((e) => [e.anchor, e]));
        const entries = topic.entries
          .map((anchor) => byAnchor.get(anchor))
          .filter((e): e is ProverbEntry => e !== undefined);
        setTopicEntries({ id: topic.id, entries });
      })
      .catch(() => !cancelled && setLoadError(true));
    return () => {
      cancelled = true;
    };
  }, [topic]);

  useEffect(() => {
    if (filters.topic || !filters.letter) return;
    let cancelled = false;
    setLetterEntries(null);
    // Browsing every letter downloads the whole book, like a first search.
    (filters.letter === ALL_LETTERS
      ? fetchAllLetters()
      : fetchLetter(filters.letter)
    )
      .then((entries) => !cancelled && setLetterEntries(entries))
      .catch(() => !cancelled && setLoadError(true));
    return () => {
      cancelled = true;
    };
  }, [filters.topic, filters.letter]);

  // The whole book is about 16 MB, so the letters a search needs are
  // downloaded on the first search rather than ahead of it.
  useEffect(() => {
    if (!filters.query || search) {
      setSearchLoading(false);
      return;
    }
    let cancelled = false;
    setSearchLoading(true);
    fetchAllLetters()
      .then((entries) => {
        if (!cancelled) setSearch({ entries, ms: buildSearch(entries) });
      })
      .catch(() => !cancelled && setLoadError(true))
      .finally(() => !cancelled && setSearchLoading(false));
    return () => {
      cancelled = true;
    };
  }, [filters.query, search]);

  // Searching spans every letter; browsing is one letter, or every letter
  // in book order. A Tiểu chủ đề spans every letter too, in book order even
  // when searched, and the letter, if chosen, narrows it.
  const baseEntries = useMemo(() => {
    const searched = filters.query
      ? search?.ms
          .search(filters.query)
          .map((r) => search.entries[r.id as number])
      : undefined;
    if (filters.topic) {
      // A link to a Tiểu chủ đề the index doesn't have shows nothing.
      if (topics.length > 0 && !topic) return [];
      if (topicEntries?.id !== filters.topic) return null;
      let entries = topicEntries.entries;
      if (filters.query) {
        if (!searched) return null;
        const found = new Set(searched.map((e) => e.anchor));
        entries = entries.filter((e) => found.has(e.anchor));
      }
      return filters.letter
        ? entries.filter((e) => e.letter === filters.letter)
        : entries;
    }
    if (filters.query) return searched ?? null;
    return letterEntries ?? null;
  }, [filters, topics, topic, search, topicEntries, letterEntries]);

  const results = useMemo(
    () => baseEntries?.filter((e) => matchesFacets(e, filters)) ?? null,
    [baseEntries, filters]
  );

  const sourceCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const e of baseEntries ?? [])
      for (const s of e.sources) counts.set(s, (counts.get(s) ?? 0) + 1);
    for (const s of filters.sources) if (!counts.has(s)) counts.set(s, 0);
    return Array.from(counts).sort((a, b) => a[0].localeCompare(b[0], "vi"));
  }, [baseEntries, filters.sources]);

  return {
    sources,
    topics,
    topic,
    results,
    sourceCounts,
    loadError,
    searchLoading,
  };
}

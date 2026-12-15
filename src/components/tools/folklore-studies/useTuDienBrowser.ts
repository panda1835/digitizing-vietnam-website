"use client";

import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import {
  TuDienEntry,
  TU_DIEN_ALPHABET,
  cleanCategory,
  entriesForLetter,
  firstLetter,
  fetchTuDienLetter,
  loadTuDienSearch,
  tuDienFileLetter,
} from "@/lib/dictionaries/tu-dien";

/** Browsing and hash landing state; the page owns only presentation and its scan popup. */
export function useTuDienBrowser() {
  // Client-side search and browse states
  const [pendingSearches, setPendingSearches] = useState(0);
  const searchLoading = pendingSearches > 0;
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<TuDienEntry[]>([]);

  // Category filter
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");

  // Alphabet browsing state
  const [selectedLetter, setSelectedLetter] = useState<string>("A");
  const [letterEntries, setLetterEntries] = useState<
    Record<string, TuDienEntry[]>
  >({});
  const [pendingLetters, setPendingLetters] = useState(0);
  const letterLoading = pendingLetters > 0;

  // Pagination state
  const [visibleCount, setVisibleCount] = useState<number>(10);

  // Entry linked from the URL hash (#<id>), ringed until the reader changes
  // the letter, search or category
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const pendingScrollIdRef = useRef<string | null>(null);
  // Bumped by reader actions so an in-flight hash landing doesn't override them
  const landingTokenRef = useRef(0);
  const searchTokenRef = useRef(0);

  const fetchLetter = useCallback(async (letter: string) => {
    const file = tuDienFileLetter(letter);
    setPendingLetters((count) => count + 1);
    try {
      const entries = await fetchTuDienLetter(file);
      setLetterEntries((previous) => ({ ...previous, [file]: entries }));
      return entries;
    } catch (error) {
      console.error("Error loading dictionary letter:", error);
      return [];
    } finally {
      setPendingLetters((count) => count - 1);
    }
  }, []);

  const loadSearchIndex = async () => {
    setPendingSearches((count) => count + 1);
    try {
      return await loadTuDienSearch();
    } catch (error) {
      console.error("Error loading dictionary search:", error);
      return null;
    } finally {
      setPendingSearches((count) => count - 1);
    }
  };

  const cancelHashLanding = () => {
    landingTokenRef.current++;
    pendingScrollIdRef.current = null;
    setHighlightedId(null);
  };

  // Execute full-text search
  const handleSearch = async (query: string) => {
    cancelHashLanding();
    const token = ++searchTokenRef.current;
    setSearchQuery(query);
    setVisibleCount(10); // Reset page count

    if (!query.trim()) {
      setSearchResults([]);
      return;
    }

    const ms = await loadSearchIndex();
    if (ms && token === searchTokenRef.current) {
      setSearchResults(
        ms.search(query).map((result) => ({
          id: String(result.id),
          poem: result.poem,
          category: result.category,
          letter: result.letter,
        }))
      );
    }
  };

  // Handle letter filter click
  const handleLetterClick = (letter: string) => {
    cancelHashLanding();
    searchTokenRef.current++;
    setSearchQuery("");
    setSelectedLetter(letter);
    setVisibleCount(10);
    fetchLetter(letter);
  };

  // Show the entry whose id is the URL hash: clear filters, select its letter,
  // show enough entries to include it, then scroll to and ring it. Returns
  // false when the id isn't in the data (or the reader acted first), so the
  // caller falls back to the default view.
  const landOnEntry = async (id: string) => {
    const token = ++landingTokenRef.current;
    const ms = await loadSearchIndex();
    const fields = ms?.getStoredFields(id);
    if (!fields || token !== landingTokenRef.current) return false;

    const poem = String(fields.poem ?? "");
    const fileLetter = String(fields.letter ?? "");
    // Letter files file Đ under D; other letters keep their accented
    // initials (Ă, Ô…) in the plain letter's file
    const letter = fileLetter === "D" ? firstLetter(poem) : fileLetter;
    if (!TU_DIEN_ALPHABET.includes(letter)) return false;

    setSearchQuery("");
    setSearchResults([]);
    setSelectedCategory("ALL");
    setSelectedLetter(letter);

    const rawEntries = await fetchLetter(letter);
    if (token !== landingTokenRef.current) return true;
    const index = entriesForLetter(rawEntries, letter).findIndex(
      (e) => e.id === id
    );
    if (index === -1) return true;

    setVisibleCount(Math.max(10, index + 1));
    setHighlightedId(id);
    pendingScrollIdRef.current = id;
    return true;
  };

  // Land on the hash's entry, or load the initial letter chunk 'A'
  useEffect(() => {
    let id = "";
    try {
      id = decodeURIComponent(window.location.hash.slice(1));
    } catch {
      // Malformed hash: show the default view
    }
    (async () => {
      if (id && (await landOnEntry(id))) return;
      fetchLetter("A");
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Load missing explanation details for paginated results (especially during global search)
  const detailsMap = useMemo(
    () =>
      Object.fromEntries(
        Object.values(letterEntries)
          .flat()
          .map((entry) => [entry.id, entry])
      ),
    [letterEntries]
  );

  // Filter & Resolve entries to display based on active letter/search and categories
  const currentEntries = useMemo(() => {
    let list: TuDienEntry[] = [];

    if (searchQuery.trim()) {
      list = searchResults;
    } else {
      const baseFile = selectedLetter === "Đ" ? "D" : selectedLetter;
      list = entriesForLetter(letterEntries[baseFile] || [], selectedLetter);
    }

    // Filter by Category
    if (selectedCategory !== "ALL") {
      list = list.filter((e) => {
        const cat = e.category || detailsMap[e.id]?.category;
        return cleanCategory(cat).includes(selectedCategory);
      });
    }

    return list;
  }, [
    searchQuery,
    searchResults,
    selectedLetter,
    letterEntries,
    selectedCategory,
    detailsMap,
  ]);

  useEffect(() => {
    const missingLetters = new Set(
      currentEntries
        .slice(0, visibleCount)
        .filter((entry) => entry.explanation === undefined && entry.letter)
        .map((entry) => tuDienFileLetter(entry.letter!))
        .filter((letter) => !letterEntries[letter])
    );
    missingLetters.forEach((letter) => {
      void fetchLetter(letter);
    });
  }, [currentEntries, visibleCount, letterEntries, fetchLetter]);

  // Scroll the hash's entry into view once it has rendered
  useEffect(() => {
    const id = pendingScrollIdRef.current;
    if (!id || letterLoading || searchLoading) return;
    const el = document.getElementById(id);
    if (!el) return;
    pendingScrollIdRef.current = null;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [
    highlightedId,
    currentEntries,
    visibleCount,
    letterLoading,
    searchLoading,
  ]);

  return {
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
  };
}

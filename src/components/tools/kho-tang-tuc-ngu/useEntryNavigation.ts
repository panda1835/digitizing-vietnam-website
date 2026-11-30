"use client";
import { useCallback, useEffect, useState } from "react";
import { ModalItem, topAnchor } from "./EntryModal";
import { AVAILABLE_LETTERS, letterOfAnchor } from "./data";
const ANCHOR_HASH = /^#(.+-\d+)$/;

export function useEntryNavigation() {
  const [modalStack, setModalStack] = useState<ModalItem[]>([]);
  // A #C-484 hash opens that entry in the modal, on load and on change.
  useEffect(() => {
    const openFromHash = () => {
      let hash: string;
      try {
        hash = decodeURIComponent(window.location.hash);
      } catch {
        return;
      }
      const match = hash.match(ANCHOR_HASH);
      if (!match) return;
      const anchor = match[1].normalize("NFC");
      setModalStack([anchor]);
      // A shared link names no letter; show the list at the entry's own.
      const params = new URLSearchParams(window.location.search);
      if (
        !params.has("l") &&
        !params.has("cd") &&
        AVAILABLE_LETTERS.includes(letterOfAnchor(anchor))
      ) {
        params.set("l", letterOfAnchor(anchor));
        window.history.replaceState(
          null,
          "",
          `${window.location.pathname}?${params}${window.location.hash}`
        );
      }
    };
    openFromHash();
    window.addEventListener("hashchange", openFromHash);
    return () => window.removeEventListener("hashchange", openFromHash);
  }, []);

  // The hash follows the Proverb Entry shown in the modal, or the one a
  // shown Từ điển Entry was followed from, so its URL can be shared.
  useEffect(() => {
    const top = topAnchor(modalStack);
    const url = `${window.location.pathname}${window.location.search}${
      top ? `#${top}` : ""
    }`;
    window.history.replaceState(window.history.state, "", url);
  }, [modalStack]);

  const pushModal = useCallback(
    (item: ModalItem) => setModalStack((stack) => [...stack, item]),
    []
  );
  const openModal = useCallback((item: ModalItem) => setModalStack([item]), []);
  const backModal = useCallback(
    () => setModalStack((stack) => stack.slice(0, -1)),
    []
  );
  const closeModal = useCallback(() => setModalStack([]), []);
  return { modalStack, pushModal, openModal, backModal, closeModal };
}

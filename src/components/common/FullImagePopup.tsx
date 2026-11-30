"use client";

import type { ReactNode } from "react";
import { ScanViewer } from "./ScanViewer";

/** Compatibility API for dictionary and collection image popups. */
export default function FullImagePopup({
  isOpen,
  onClose,
  imageUrl,
  title,
}: {
  isOpen: boolean;
  onClose: () => void;
  imageUrl: string;
  title?: string;
  children?: ReactNode;
}) {
  return isOpen ? (
    <ScanViewer
      src={imageUrl}
      alt={title || "Dictionary page"}
      onClose={onClose}
      mode="page"
    />
  ) : null;
}

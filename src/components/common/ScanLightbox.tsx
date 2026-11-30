"use client";

import { ScanViewer, ScanViewerProps } from "./ScanViewer";

/** Compatibility API for the proverb tools. */
export function ScanLightbox(props: Omit<ScanViewerProps, "mode">) {
  return <ScanViewer {...props} mode="scan" />;
}

"use client";

import { useState } from "react";
import {
  ScanHighlights,
  type ScanBox,
} from "@/components/common/ScanHighlights";
import { ScanViewer } from "@/components/common/ScanViewer";
import { getTaberdScanUrl } from "./utils";

export default function TaberdScanPreview({
  scanId,
  label,
  boxes = [],
}: {
  scanId: string;
  label: string;
  boxes?: ScanBox[];
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [loaded, setLoaded] = useState(false);

  return (
    <>
      <button
        type="button"
        aria-label={label}
        aria-haspopup="dialog"
        onClick={() => setIsOpen(true)}
        className="relative block w-24 shrink-0 self-start cursor-zoom-in overflow-hidden rounded border bg-stone-100 sm:w-32"
      >
        {/* The image determines the frame size so the overlay uses the same proportions. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          ref={(image) => {
            if (image?.complete && image.naturalWidth) setLoaded(true);
          }}
          src={getTaberdScanUrl(scanId, 256)}
          alt={label}
          loading="lazy"
          onLoad={() => setLoaded(true)}
          className="block h-auto w-full"
        />
        {loaded && boxes.length > 0 && <ScanHighlights boxes={boxes} />}
      </button>
      {isOpen && (
        <ScanViewer
          src={getTaberdScanUrl(scanId)}
          alt={label}
          onClose={() => setIsOpen(false)}
          mode="page"
          closeOnOutsideImageClick
          boxes={boxes}
        />
      )}
    </>
  );
}

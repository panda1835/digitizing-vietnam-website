"use client";

import { useEffect, useState, type ReactNode } from "react";
import MiradorViewer from "@/components/mirador/MiradorViewer";

export default function BookViews({
  showPdf,
  manifestUrl,
  canvasId,
  children,
}: {
  showPdf: boolean;
  manifestUrl: string;
  canvasId: string;
  children: ReactNode;
}) {
  const [hasOpenedPdf, setHasOpenedPdf] = useState(showPdf);

  useEffect(() => {
    if (showPdf) setHasOpenedPdf(true);
  }, [showPdf]);

  return (
    <div className="relative">
      {(showPdf || hasOpenedPdf) && (
        // Keep the viewer's dimensions so switching modes does not resize its viewport.
        <div
          className={
            showPdf
              ? undefined
              : "invisible absolute inset-x-0 top-0 h-0 overflow-hidden"
          }
          aria-hidden={!showPdf}
        >
          <MiradorViewer
            manifestUrl={manifestUrl}
            canvasId={canvasId}
            pdfActive={showPdf}
          />
        </div>
      )}
      {children}
    </div>
  );
}

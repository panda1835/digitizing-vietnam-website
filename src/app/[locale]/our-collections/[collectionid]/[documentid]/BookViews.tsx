"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import MiradorViewer from "@/components/mirador/MiradorViewer";

export default function BookViews({
  showPdf,
  pdfLabel,
  textLabel,
  manifestUrl,
  canvasId,
  entryCanvasId,
  children,
}: {
  showPdf: boolean;
  pdfLabel: string;
  textLabel: string;
  manifestUrl: string;
  canvasId: string;
  /** The scan the Entry named in ?muc= starts on. */
  entryCanvasId?: string;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [hasOpenedPdf, setHasOpenedPdf] = useState(showPdf);

  useEffect(() => {
    if (showPdf) setHasOpenedPdf(true);
  }, [showPdf]);

  const views = [
    { id: "pdf", label: pdfLabel },
    { id: "text", label: textLabel },
  ];

  return (
    <div className="relative">
      <div className="mt-3 flex flex-wrap gap-2">
        {views.map(({ id, label }) => {
          const query = new URLSearchParams(searchParams.toString());
          query.set("view", id);
          const active = showPdf === (id === "pdf");
          if (!active && id === "pdf" && query.has("muc")) {
            query.delete("canvasId");
          }
          // Several Entries can start on one scan, so the scan alone can't say
          // which was open; drop it only once the reader has left its scan.
          const scan = query.get("canvasId");
          if (!active && id === "text" && scan && scan !== entryCanvasId) {
            query.delete("muc");
            query.delete("ten");
            query.delete("chu-thich");
          }

          return (
            <Link
              key={id}
              href={`${pathname}?${query}`}
              scroll={false}
              aria-current={active ? "page" : undefined}
              className={`inline-flex min-h-11 items-center rounded-md border border-branding-black px-4 text-sm font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-branding-black ${
                active
                  ? "bg-branding-black text-white"
                  : "text-branding-black hover:bg-branding-black/5"
              }`}
            >
              {label}
            </Link>
          );
        })}
      </div>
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

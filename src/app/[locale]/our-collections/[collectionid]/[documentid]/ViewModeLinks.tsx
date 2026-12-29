"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";

export default function ViewModeLinks({
  pdfLabel,
  textLabel,
}: {
  pdfLabel: string;
  textLabel: string;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const activeView = searchParams.get("view") === "text" ? "text" : "pdf";
  const views = [
    { id: "pdf", label: pdfLabel },
    { id: "text", label: textLabel },
  ];

  return (
    <div className="mt-3 flex flex-wrap gap-2">
      {views.map(({ id, label }) => {
        const query = new URLSearchParams(searchParams.toString());
        query.set("view", id);
        const active = id === activeView;
        // A canvasId left from an earlier look at the scans would win over the open Entry's page.
        if (id === "pdf" && !active) query.delete("canvasId");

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
  );
}

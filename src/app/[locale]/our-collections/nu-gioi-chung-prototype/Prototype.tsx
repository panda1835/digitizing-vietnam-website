"use client";
// PROTOTYPE, throwaway. Which way should the reader sit in the site's frame?
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, ChevronLeft, ChevronRight, List, X } from "lucide-react";
import { Link } from "@/i18n/routing";
import { PageHeader } from "@/components/common/PageHeader";
import { FOCUS, PaneSwitch, PdfPane, TextContent, TocColumns, TocTree, issueLabel, serif, useReader, type Reader } from "./shared";

const tocBtn = `inline-flex min-h-10 items-center gap-2 rounded-lg bg-[#85590f] px-4 py-2 text-sm font-semibold text-white hover:bg-[#6d490c] ${FOCUS}`;
const show = (r: Reader, p: "text" | "pdf") => (r.pane === p ? "" : "max-md:hidden");
const CRUMBS = [
  { label: "Bộ sưu tập", href: "/our-collections" },
  { label: "Nữ Giới Chung" },
];

/** A: a framed reader inside the site's normal page. Contents slide over the text. */
function VariantA({ r }: { r: Reader }) {
  const [toc, setToc] = useState(false);
  return (
    <div className="pb-16">
      <PageHeader locale="vi" title="Nữ Giới Chung" subtitle="Tờ báo phụ nữ đầu tiên của Việt Nam, 1918" breadcrumbItems={CRUMBS} />
      <div className="mt-6 flex h-[85dvh] min-h-[30rem] flex-col overflow-hidden rounded-2xl border border-black/15 bg-white">
        <div className="flex flex-wrap items-center gap-3 border-b border-black/10 p-3">
          <button type="button" aria-expanded={toc} onClick={() => setToc(!toc)} className={tocBtn}>
            {toc ? <X className="h-4 w-4" aria-hidden /> : <List className="h-4 w-4" aria-hidden />} Mục lục
          </button>
          <span className={`${serif.className} font-bold`}>{issueLabel(r.issue)}</span>
          <PaneSwitch r={r} className="w-full md:hidden" />
        </div>
        <div className="relative grid min-h-0 flex-1 md:grid-cols-2">
          <div ref={r.textRef} className={`overflow-y-auto ${show(r, "text")}`}>
            <TextContent r={r} />
          </div>
          <div className={`min-h-0 ${show(r, "pdf")}`}>
            <PdfPane r={r} />
          </div>
          {toc && (
            <div className="absolute inset-y-0 left-0 z-10 w-full overflow-y-auto border-r border-black/15 bg-white p-3 shadow-xl md:w-1/2">
              <TocTree r={r} onPick={() => setToc(false)} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/** B: the reader takes the whole window; the site is one link away. Contents push the panes aside and stay. */
function VariantB({ r }: { r: Reader }) {
  const [toc, setToc] = useState(false);
  useEffect(() => {
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.documentElement.style.overflow = "";
    };
  }, []);
  return (
    <div className="fixed inset-0 z-[55] flex flex-col bg-white">
      <div className="flex items-center gap-3 border-b border-black/15 bg-branding-white px-3 py-2">
        <button type="button" aria-expanded={toc} onClick={() => setToc(!toc)} className={tocBtn}>
          {toc ? <X className="h-4 w-4" aria-hidden /> : <List className="h-4 w-4" aria-hidden />}
          <span className="max-sm:sr-only">Mục lục</span>
        </button>
        <span className={`${serif.className} min-w-0 flex-1 truncate font-bold`}>
          <span className="max-md:hidden">Nữ Giới Chung · {issueLabel(r.issue)}</span>
          <span className="md:hidden">Số {r.issue?.so}</span>
        </span>
        <PaneSwitch r={r} className="md:hidden" />
        <Link href="/our-collections" className={`inline-flex items-center gap-1 text-sm hover:underline ${FOCUS}`}>
          <ArrowLeft className="h-4 w-4" aria-hidden /> <span className="max-md:sr-only">Digitizing Việt Nam</span>
        </Link>
      </div>
      <div className="flex min-h-0 flex-1">
        {toc && (
          <div className="w-full shrink-0 overflow-y-auto border-r border-black/15 bg-branding-white p-2 md:w-80">
            <TocTree r={r} onPick={() => window.innerWidth < 768 && setToc(false)} />
          </div>
        )}
        <div className={`grid min-h-0 min-w-0 flex-1 md:grid-cols-2 ${toc ? "max-md:hidden" : ""}`}>
          <div ref={r.textRef} className={`overflow-y-auto ${show(r, "text")}`}>
            <div className="mx-auto max-w-[44rem]">
              <TextContent r={r} />
            </div>
          </div>
          <div className={`min-h-0 ${show(r, "pdf")}`}>
            <PdfPane r={r} />
          </div>
        </div>
      </div>
    </div>
  );
}

/** C: edge to edge under the site's header. The text is the page and scrolls with it; the PDF stays put beside it. */
function VariantC({ r }: { r: Reader }) {
  const [toc, setToc] = useState(false);
  const [split, setSplit] = useState(42);
  const panes = useRef<HTMLDivElement>(null);
  const anchor = useRef<{ el: Element; into: number; h: number } | null>(null);

  // The site's layout owns the nav bar and must not change, so this page alone pins it, while mounted.
  useEffect(() => {
    const header = document.querySelector("header");
    if (!header) return;
    const root = document.documentElement;
    const ro = new ResizeObserver(() => root.style.setProperty("--ngc-nav", `${header.offsetHeight}px`));
    ro.observe(header);
    return () => {
      ro.disconnect();
      root.style.removeProperty("--ngc-nav");
    };
  }, []);

  // Narrowing the text reflows everything above the reader; hold on to the Item at the top of the window.
  const top = () => (panes.current?.querySelector<HTMLElement>("[role=separator]")?.getBoundingClientRect().top ?? 0) + 20;
  const resize = (to: number) => {
    const el = Array.from(panes.current?.querySelectorAll("article") ?? []).find((a) => a.getBoundingClientRect().bottom > top());
    const at = el?.getBoundingClientRect();
    anchor.current = el && at ? { el, into: top() - at.top, h: at.height } : null;
    setSplit(Math.min(75, Math.max(20, to)));
  };
  useLayoutEffect(() => {
    const a = anchor.current;
    anchor.current = null;
    if (!a || window.scrollY < 200) return;
    const at = a.el.getBoundingClientRect();
    window.scrollBy({ top: at.top + (a.into / a.h) * at.height - top(), behavior: "instant" as ScrollBehavior });
  }, [split]);

  return (
    <div className="relative ml-[calc(50%-50vw)] w-screen bg-white">
      <style>{`body header{position:sticky;top:0;z-index:50}`}</style>
      <div className="sticky top-[var(--ngc-nav,0px)] z-40 border-y border-black/15 bg-branding-white">
        <div className="flex h-14 items-center gap-4 px-4 md:px-8">
          <button type="button" aria-expanded={toc} onClick={() => setToc(!toc)} className={tocBtn}>
            {toc ? <X className="h-4 w-4" aria-hidden /> : <List className="h-4 w-4" aria-hidden />} Mục lục
          </button>
          <span className={`${serif.className} min-w-0 flex-1 truncate font-bold`}>
            <span className="max-md:hidden">Nữ Giới Chung · </span>
            {issueLabel(r.issue)}
          </span>
        </div>
        {toc && (
          <div className="absolute inset-x-0 top-full h-[min(70dvh,calc(100dvh-var(--ngc-nav,0px)-3.5rem))] overflow-hidden border-b border-black/15 bg-white shadow-2xl">
            <TocColumns r={r} onPick={() => setToc(false)} />
          </div>
        )}
      </div>
      <div
        ref={panes}
        style={{ "--split": `${split}%` } as CSSProperties}
        className="md:grid md:grid-cols-[var(--split)_0.75rem_minmax(0,1fr)]"
      >
        <div ref={r.textRef} className={show(r, "text")}>
          <div className="mx-auto max-w-[44rem] px-2 pb-24 md:px-6">
            <TextContent r={r} />
          </div>
        </div>
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Kéo để đổi độ rộng hai bên"
          aria-valuenow={Math.round(split)}
          aria-valuemin={20}
          aria-valuemax={75}
          tabIndex={0}
          title="Kéo để đổi độ rộng; bấm đúp để về mặc định"
          onPointerDown={(e) => {
            e.preventDefault();
            e.currentTarget.focus();
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
            const b = panes.current!.getBoundingClientRect();
            resize(((e.clientX - b.left) / b.width) * 100);
          }}
          onDoubleClick={() => resize(42)}
          onKeyDown={(e) => {
            if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
            e.preventDefault();
            e.stopPropagation();
            resize(split + (e.key === "ArrowLeft" ? -2 : 2));
          }}
          className={`group sticky top-[calc(var(--ngc-nav,0px)+3.5rem)] z-10 hidden h-[calc(100dvh-var(--ngc-nav,0px)-3.5rem)] cursor-col-resize touch-none items-center justify-center border-x border-black/15 bg-[#efece5] hover:bg-[#e6d3ae] active:bg-[#e6d3ae] md:flex ${FOCUS}`}
        >
          <span aria-hidden className="h-12 w-1 rounded-full bg-[#767676] group-hover:bg-[#85590f]" />
        </div>
        <div className={`sticky top-[calc(var(--ngc-nav,0px)+3.5rem)] h-[calc(100dvh-var(--ngc-nav,0px)-3.5rem)] ${show(r, "pdf")}`}>
          <PdfPane r={r} />
        </div>
      </div>
      <div className="fixed inset-x-0 bottom-16 z-40 mx-auto w-56 shadow-xl md:hidden">
        <PaneSwitch r={r} />
      </div>
    </div>
  );
}

const VARIANTS = { A: ["Trong khung trang", VariantA], B: ["Toàn cửa sổ", VariantB], C: ["Tràn viền", VariantC] } as const;
type V = keyof typeof VARIANTS;

export default function Prototype() {
  const first = useSearchParams().get("variant");
  const [v, setV] = useState<V>(first === "A" || first === "B" ? first : "C");
  const r = useReader();
  const cycle = (d: number) => {
    const ks = Object.keys(VARIANTS) as V[];
    const next = ks[(ks.indexOf(v) + d + 3) % 3];
    window.history.replaceState(null, "", `?variant=${next}`);
    window.scrollTo(0, 0);
    setV(next);
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest?.("input,textarea,[contenteditable]")) return;
      if (e.key === "ArrowLeft") cycle(-1);
      if (e.key === "ArrowRight") cycle(1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  const [name, View] = VARIANTS[v];
  return (
    <>
      <View r={r} />
      <div className="fixed bottom-3 left-1/2 z-[80] flex -translate-x-1/2 items-center gap-1 whitespace-nowrap rounded-full bg-fuchsia-800 px-2 py-1 text-sm text-white shadow-2xl">
        <button type="button" aria-label="Previous variant" onClick={() => cycle(-1)} className="p-2">
          <ChevronLeft className="h-4 w-4" />
        </button>
        <span>
          {v} ({name})
        </span>
        <button type="button" aria-label="Next variant" onClick={() => cycle(1)} className="p-2">
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </>
  );
}

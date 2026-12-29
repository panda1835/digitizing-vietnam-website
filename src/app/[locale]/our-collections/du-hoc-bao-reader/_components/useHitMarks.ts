import { useLayoutEffect, type RefObject } from "react";

import type { Search, Step } from "../_data/search";
import { hitRanges } from "./hitRanges";

const HIT = "dhb-hit";
const NOW = "dhb-hit-now";

// Brown tints from DESIGN.md; the text over both stays above 4.5:1
// (#181818 on #ecd3a5 is 12:1, white on #85590f is 6:1).
export const hitStyles = `
::highlight(${HIT}) { background-color: #ecd3a5; color: #181818; }
::highlight(${NOW}) { background-color: #85590f; color: #fff; }
`;

/**
 * Marks every Hit in the open Issue's text, and the current one more
 * strongly, without touching the rendered Markdown: Custom Highlights where
 * the browser has them, otherwise boxes drawn over the text in `layerRef`.
 */
export function useHitMarks(
  found: Search | null,
  key: string,
  current: Step | null,
  shown: unknown,
  layerRef: RefObject<HTMLDivElement>
) {
  useLayoutEffect(() => {
    const group = found?.groups.find((each) => each.key === key);
    if (!group || !shown) return;
    const others: Range[] = [];
    const now: Range[] = [];
    for (const result of group.results)
      hitRanges(result).forEach((range, k) => {
        if (!range) return;
        const isNow =
          current?.key === key &&
          current.id === result.item.id &&
          current.hit === k;
        (isNow ? now : others).push(range);
      });

    if (typeof Highlight !== "undefined" && "highlights" in CSS) {
      CSS.highlights.set(HIT, new Highlight(...others));
      CSS.highlights.set(NOW, new Highlight(...now));
      return () => {
        CSS.highlights.delete(HIT);
        CSS.highlights.delete(NOW);
      };
    }

    const layer = layerRef.current;
    if (!layer) return;
    const draw = () => {
      const origin = layer.getBoundingClientRect();
      const boxes: HTMLElement[] = [];
      const add = (range: Range, strong: boolean) => {
        for (const rect of Array.from(range.getClientRects())) {
          const box = document.createElement("div");
          Object.assign(box.style, {
            position: "absolute",
            left: `${rect.left - origin.left}px`,
            top: `${rect.top - origin.top}px`,
            width: `${rect.width}px`,
            height: `${rect.height}px`,
            // Multiplied, so the text shows through at its own darkness.
            mixBlendMode: "multiply",
            backgroundColor: strong ? "#e2b96f" : "#ecd3a5",
            boxShadow: strong ? "inset 0 -3px 0 #85590f" : "",
          });
          boxes.push(box);
        }
      };
      others.forEach((range) => add(range, false));
      now.forEach((range) => add(range, true));
      layer.replaceChildren(...boxes);
    };
    let dead = false;
    draw();
    const sized = new ResizeObserver(draw);
    sized.observe(layer);
    document.fonts.ready.then(() => !dead && draw());
    return () => {
      dead = true;
      sized.disconnect();
      layer.replaceChildren();
    };
  }, [found, key, current, shown, layerRef]);
}

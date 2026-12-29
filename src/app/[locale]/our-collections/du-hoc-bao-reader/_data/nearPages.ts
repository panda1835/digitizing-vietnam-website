export type NearPages = {
  /** The pages in view, counted from 1. */
  seen: number[];
  /** Those, and any within one more view's height above or below. */
  near: number[];
};

/** Each sheet's edges are measured from the top of the view, `height` tall. */
export function nearPages(
  sheets: { top: number; bottom: number }[],
  height: number
): NearPages {
  const within = (reach: number) =>
    sheets.flatMap(({ top, bottom }, k) =>
      bottom > -reach && top < height + reach ? [k + 1] : []
    );
  return { seen: within(0), near: within(height) };
}

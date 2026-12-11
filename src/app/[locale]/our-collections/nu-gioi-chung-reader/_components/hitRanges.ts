import { fieldsOf, type Hit, type SearchResult } from "../_data/search";
import { articleId } from "./TextPane";

type Piece = { node: Text; at: number };
type Laid = { text: string; pieces: Piece[] };

const BLOCK = "p, h2, td, th, li";

/**
 * A field's text as the page lays it out: text nodes in order, with a line
 * break wherever renderedText breaks a line (a <br>, or a new block).
 */
function layOut(root: Element): Laid {
  const walker = document.createTreeWalker(
    root,
    NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT,
    {
      acceptNode: (node) =>
        node instanceof Element && node.matches("[data-unsearched]")
          ? NodeFilter.FILTER_REJECT
          : NodeFilter.FILTER_ACCEPT,
    }
  );
  let text = "";
  const pieces: Piece[] = [];
  let broken = false;
  let block: Element | null = null;
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (node instanceof HTMLBRElement) broken = true;
    if (!(node instanceof Text) || !node.data) continue;
    const ownBlock = node.parentElement?.closest(BLOCK) ?? null;
    if (text && (broken || ownBlock !== block)) text += "\n";
    broken = false;
    block = ownBlock;
    pieces.push({ node, at: text.length });
    text += node.data;
  }
  return { text, pieces };
}

function pointAt({ pieces }: Laid, offset: number, end: boolean) {
  // At a piece's edge, a start belongs to the piece after it and an end to the one before.
  let k = pieces.length - 1;
  while (k > 0 && (end ? pieces[k].at >= offset : pieces[k].at > offset)) k--;
  return { node: pieces[k].node, offset: offset - pieces[k].at };
}

/**
 * Each Hit of a Result as a Range on the page, or null where it has none
 * there: a title the page doesn't show, or a field laid out unlike the
 * search's own text, which would mark the wrong words.
 */
export function hitRanges(result: SearchResult): (Range | null)[] {
  const article = document.getElementById(articleId(result.item.id));
  const fields = fieldsOf(result.item);
  const laid: Partial<Record<Hit["field"], Laid | null>> = {};
  const layoutOf = (field: "header" | "text") => {
    if (laid[field] === undefined) {
      const root = article?.querySelector(`[data-${field}]`);
      const each = root ? layOut(root) : null;
      laid[field] = each && each.text === fields[field] ? each : null;
    }
    return laid[field];
  };
  return result.hits.map((hit) => {
    if (hit.field === "title") return null;
    const each = layoutOf(hit.field);
    if (!each) return null;
    const start = pointAt(each, hit.start, false);
    const end = pointAt(each, hit.end, true);
    const range = document.createRange();
    range.setStart(start.node, start.offset);
    range.setEnd(end.node, end.offset);
    return range;
  });
}

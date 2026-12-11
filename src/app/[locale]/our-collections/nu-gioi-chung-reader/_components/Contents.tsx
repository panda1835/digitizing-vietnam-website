"use client";

import {
  memo,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type RefObject,
} from "react";
import { useTranslations } from "next-intl";
import { ChevronDown } from "lucide-react";

import { groupByMuc, type IssueContents } from "../_data/issues";

const rowClass = "w-full rounded p-3 text-start [overflow-wrap:anywhere]";

function Contents({
  issue,
  activeId,
  scrollerRef,
  onPick,
}: {
  issue: IssueContents;
  activeId: number | null;
  /** The panel this list scrolls in. */
  scrollerRef: RefObject<HTMLDivElement>;
  onPick: (id: number) => void;
}) {
  const t = useTranslations("NuGioiChungReader");
  const listRef = useRef<HTMLDivElement>(null);
  const listId = useId();
  const { so } = issue;

  const [closed, setClosed] = useState<ReadonlySet<string>>(new Set());
  const setOpen = (muc: string, open: boolean) => {
    const next = new Set(closed);
    if (open) next.delete(muc);
    else next.add(muc);
    setClosed(next);
  };
  // A new Current Item opens its Mục, which the reader may then close again.
  const [followed, setFollowed] = useState({ so, activeId });
  if (followed.so !== so || followed.activeId !== activeId) {
    setFollowed({ so, activeId });
    const muc = issue.items.find(({ id }) => id === activeId)?.muc;
    if (muc !== undefined && closed.has(muc)) setOpen(muc, true);
  }

  useLayoutEffect(() => {
    scrollerRef.current!.scrollTop = 0;
  }, [so, scrollerRef]);

  // Followed as the Current Item changes, not as the tab opens, so that the
  // list is still where the reader left it when they come back.
  useLayoutEffect(() => {
    const scroller = scrollerRef.current!;
    const row = listRef.current!.querySelector("[aria-current]");
    if (!row) return;
    const view = scroller.getBoundingClientRect();
    const { top, bottom, height } = row.getBoundingClientRect();
    if (top < view.top || bottom > view.bottom)
      scroller.scrollTop += top - view.top - (view.height - height) / 2;
  }, [so, activeId, scrollerRef]);

  return (
    <div ref={listRef} lang="vi" className="space-y-2 p-4 max-md:pb-20">
      {groupByMuc(issue.items).map(([muc, members], k) => (
        <section key={muc} aria-label={muc}>
          <h3>
            <button
              type="button"
              className="group/muc flex w-full items-baseline gap-2.5 rounded p-3 text-start font-bold hover:bg-black/5"
              aria-expanded={!closed.has(muc)}
              aria-controls={`${listId}-${k}`}
              onClick={() => setOpen(muc, closed.has(muc))}
            >
              <span className="min-w-0 flex-1">{muc}</span>
              <span className="font-halyard font-normal text-[#767676]">
                <span aria-hidden>{members.length}</span>
                <span className="sr-only">
                  {t("itemCount", { n: members.length })}
                </span>
              </span>
              <ChevronDown
                className="size-4 shrink-0 self-center transition-transform duration-150 ease-out group-aria-[expanded=false]/muc:-rotate-90 motion-reduce:transition-none"
                aria-hidden
              />
            </button>
          </h3>
          <ul id={`${listId}-${k}`} hidden={closed.has(muc)}>
            {members.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  className={`${rowClass} hover:bg-black/5 aria-[current=true]:bg-[#f6f5f2] aria-[current=true]:font-bold`}
                  aria-current={item.id === activeId || undefined}
                  onClick={() => onPick(item.id)}
                >
                  {item.title}
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

export default memo(Contents);

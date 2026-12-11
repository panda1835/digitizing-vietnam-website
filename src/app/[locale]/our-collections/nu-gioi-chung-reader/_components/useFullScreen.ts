"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useState,
  type RefObject,
} from "react";

/**
 * Lets the card fill the screen. The whole document is made full screen, not
 * the card: pop-ups and toasts are drawn outside the card and would vanish.
 * Where the browser refuses, the card still fills the window.
 */
export function useFullScreen(cardRef: RefObject<HTMLElement>) {
  const [full, setFull] = useState(false);

  const toggle = useCallback(() => {
    const entering = !full;
    setFull(entering);
    if (entering)
      document.documentElement.requestFullscreen?.().catch(() => {});
    else if (document.fullscreenElement)
      document.exitFullscreen().catch(() => {});
  }, [full]);

  useEffect(() => {
    const onChange = () => setFull(document.fullscreenElement !== null);
    document.addEventListener("fullscreenchange", onChange);
    return () => {
      document.removeEventListener("fullscreenchange", onChange);
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    };
  }, []);

  useEffect(() => {
    if (!full) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented) toggle();
    };
    // On the window, so that everything listening on the document has had its turn at this Esc.
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [full, toggle]);

  // The site behind the card must neither scroll nor take the keyboard's focus.
  useLayoutEffect(() => {
    if (!full) return;
    const { style } = document.documentElement;
    const { overflow } = style;
    style.overflow = "hidden";
    const covered: HTMLElement[] = [];
    // Stops short of the body, where pop-ups are added.
    for (
      let el: HTMLElement = cardRef.current!, parent = el.parentElement!;
      parent !== document.body;
      el = parent, parent = el.parentElement!
    )
      for (const each of Array.from(parent.children))
        if (
          each !== el &&
          each instanceof HTMLElement &&
          !each.inert &&
          !each.matches("[aria-live]")
        )
          covered.push(each);
    covered.forEach((each) => (each.inert = true));
    return () => {
      style.overflow = overflow;
      covered.forEach((each) => (each.inert = false));
    };
  }, [full, cardRef]);

  return { full, toggle };
}

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";

export type MoreSides = "start" | "end" | "both" | undefined;

/** Which sides of a sideways-scrolling line have more to see, kept up to date as it scrolls, resizes or changes. */
export function useMoreSides<T extends HTMLElement>(): [RefObject<T | null>, MoreSides] {
  const line = useRef<T>(null);
  const [more, setMore] = useState<MoreSides>(undefined);

  const measure = useCallback(() => {
    const el = line.current;
    if (!el) return;
    // A pixel's slack, since a zoomed page can stop a fraction short of the end.
    const start = el.scrollLeft > 1;
    const end = el.scrollLeft + el.clientWidth < el.scrollWidth - 1;
    setMore(start && end ? "both" : start ? "start" : end ? "end" : undefined);
  }, []);

  // After every render, since the line's contents may have changed.
  useLayoutEffect(measure);

  useEffect(() => {
    const el = line.current;
    if (!el) return;
    el.addEventListener("scroll", measure, { passive: true });
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    observer?.observe(el);
    return () => {
      el.removeEventListener("scroll", measure);
      observer?.disconnect();
    };
  }, [measure]);

  return [line, more];
}

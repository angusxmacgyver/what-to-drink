import { useEffect, type RefObject } from "react";

/** Room between the bar and the keyboard. */
const GAP = 8;

/**
 * An iPhone's keyboard covers whatever is fixed to the foot of the screen. While the bar is in use, this sets
 * --keyboard-lift to what raises it into the part of the screen still in view.
 */
export function useKeyboardLift(bar: RefObject<HTMLElement | null>, inUse: boolean) {
  useEffect(() => {
    const el = bar.current;
    const view = window.visualViewport;
    if (!inUse || !el || !view) return;
    let lift = 0;
    const place = () => {
      const resting = el.getBoundingClientRect().bottom + lift;
      // Browsers differ on whether a page slid up under the keyboard shifts what they measure. The page's own top shifts too.
      const inView = view.pageTop + document.documentElement.getBoundingClientRect().top + view.height;
      lift = Math.max(0, Math.round(resting + GAP - inView));
      el.style.setProperty("--keyboard-lift", `${lift}px`);
    };
    place();
    view.addEventListener("resize", place);
    view.addEventListener("scroll", place);
    // The bar may still have been sliding up when it was first measured.
    el.addEventListener("transitionend", place);
    return () => {
      view.removeEventListener("resize", place);
      view.removeEventListener("scroll", place);
      el.removeEventListener("transitionend", place);
      el.style.removeProperty("--keyboard-lift");
    };
  }, [bar, inUse]);
}

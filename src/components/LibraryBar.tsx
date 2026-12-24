import { useEffect, useRef, useState } from "react";
import { useKeyboardLift } from "../lib/useKeyboardLift";

type Props = {
  /** The Library header has scrolled away. */
  headerGone: boolean;
  search: string;
  onSearch: (next: string) => void;
  /** Bottles the Pick draws from. */
  pool: number;
  onPick: () => void;
};

/** Rises once the Library header has scrolled away. Then it stays while in use, even if the results bring the header back. */
export function LibraryBar({ headerGone, search, onSearch, pool, onPick }: Props) {
  const bar = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLInputElement>(null);
  const [focused, setFocused] = useState(false);
  const [up, setUp] = useState(false);
  const shown = headerGone || (up && (focused || search !== ""));
  if (shown !== up) setUp(shown);
  useKeyboardLift(bar, focused);

  // A tap outside puts a phone's keyboard away. It waits for the click, so the page can't move from under the tap.
  useEffect(() => {
    if (!focused) return;
    // Where it began is what counts: a drag that selects the search text can end outside.
    let outside = false;
    const onPointerDown = (event: PointerEvent) => {
      outside = !bar.current?.contains(event.target as Node);
    };
    const onClick = () => {
      if (outside) box.current?.blur();
    };
    // Safari sends no click for the blank page below a short list.
    const onPointerUp = (event: PointerEvent) => {
      if (event.target === document.body || event.target === document.documentElement) onClick();
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("click", onClick);
    document.addEventListener("pointerup", onPointerUp);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("click", onClick);
      document.removeEventListener("pointerup", onPointerUp);
    };
  }, [focused]);

  return (
    <div
      ref={bar}
      className={shown ? "library-bar on" : "library-bar"}
      role="region"
      aria-label="Library bar"
      aria-hidden={!shown}
      inert={!shown}
      // Safari doesn't focus a tapped button. The bar takes focus instead, so it can't drop before the tap lands.
      tabIndex={-1}
      onFocus={() => setFocused(true)}
      onBlur={(event) => setFocused(event.currentTarget.contains(event.relatedTarget))}
    >
      <div className="library-search">
        <input
          ref={box}
          aria-label="Search the Library"
          placeholder="Search the Library"
          enterKeyHint="search"
          value={search}
          onChange={(event) => onSearch(event.target.value)}
          onKeyDown={(event) => {
            // Escape anywhere else closes an open Detail.
            if (event.key === "Escape") event.stopPropagation();
            // The results are already in, so Return only puts the keyboard away.
            if (event.key === "Enter" && !event.nativeEvent.isComposing) event.currentTarget.blur();
          }}
        />
        {search ? (
          <button
            type="button"
            className="icon-button"
            aria-label="Clear search"
            onClick={() => {
              onSearch("");
              box.current?.focus();
            }}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        ) : null}
      </div>
      <button
        type="button"
        className="roll"
        onClick={() => {
          box.current?.blur();
          // The Pick button may keep focus, and that must not hold the bar up.
          setFocused(false);
          onPick();
        }}
        disabled={pool === 0}
      >
        {pool ? `Pick from ${pool}` : "No pours available"}
      </button>
    </div>
  );
}

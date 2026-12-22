import { useEffect, useLayoutEffect, useState } from "react";
import type { Theme } from "../lib/store";

/**
 * PROTOTYPE, throwaway (issue #113). Four visual directions and the one combined from them on the real app, one at a time, through
 * `?variant=`; `?theme=dark|light` picks the theme. Left and right arrow keys change direction, T the theme.
 * The look lives in shared.css (the audit's layout fixes) and one direction-N.css each.
 */
const DIRECTIONS = [
  { key: "0", name: "Today, unfixed" },
  { key: "1", name: "Islay labels" },
  { key: "2", name: "Quiet" },
  { key: "3", name: "Bold" },
  { key: "4", name: "Cask heads" },
  { key: "5", name: "Islay banner" },
];

const params = () => new URLSearchParams(window.location.search);

function readKey(): string {
  const key = params().get("variant");
  return DIRECTIONS.some((d) => d.key === key) ? key! : "5";
}

/** Read before the first paint, so a link opens in its theme. */
export function askedTheme(): Theme | null {
  const asked = params().get("theme");
  return asked === "dark" || asked === "light" ? asked : null;
}

function writeParam(name: string, value: string) {
  const next = params();
  next.set(name, value);
  window.history.replaceState(null, "", `?${next}`);
}

export function PrototypeSwitcher({ theme, onTheme }: { theme: Theme; onTheme: (next: Theme) => void }) {
  const [key, setKey] = useState(readKey);
  const [folded, setFolded] = useState(() => window.innerWidth < 900);
  const at = DIRECTIONS.findIndex((d) => d.key === key);

  useLayoutEffect(() => {
    document.documentElement.dataset.direction = key;
  }, [key]);

  // Rows change height between directions, so hold the first bottle in view where it was.
  const step = (by: number) => {
    const next = DIRECTIONS[(at + by + DIRECTIONS.length) % DIRECTIONS.length].key;
    const row = [...document.querySelectorAll<HTMLElement>("[id^='library-']")].find(
      (el) => el.getBoundingClientRect().top > 140,
    );
    const before = row?.getBoundingClientRect().top ?? 0;
    writeParam("variant", next);
    setKey(next);
    requestAnimationFrame(() => {
      if (row && window.scrollY > 0) window.scrollBy(0, row.getBoundingClientRect().top - before);
    });
  };
  const flip = () => {
    const next = theme === "dark" ? "light" : "dark";
    writeParam("theme", next);
    onTheme(next);
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const el = event.target as HTMLElement | null;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (el?.closest("input, textarea, select, [contenteditable]")) return;
      if (event.key === "ArrowLeft") step(-1);
      else if (event.key === "ArrowRight") step(1);
      else if (event.key.toLowerCase() === "t") flip();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  });

  return (
    <aside className={folded ? "proto-switch folded" : "proto-switch"} aria-label="Prototype directions">
      <button type="button" className="proto-fold" aria-expanded={!folded} onClick={() => setFolded(!folded)}>
        {folded ? key : "Hide"}
      </button>
      {folded ? null : (
        <>
          <button type="button" aria-label="Previous direction" onClick={() => step(-1)}>
            ◀
          </button>
          <span>
            {key}
            <small>{DIRECTIONS[at].name}</small>
          </span>
          <button type="button" aria-label="Next direction" onClick={() => step(1)}>
            ▶
          </button>
          <button type="button" onClick={flip}>
            {theme === "dark" ? "Dark" : "Light"}
          </button>
        </>
      )}
    </aside>
  );
}

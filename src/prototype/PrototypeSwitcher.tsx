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

/** Font pairings on option 5 (issue #115), through `?type=`; F steps through them. "" is the type as approved. */
const TYPES = [
  { key: "", name: "As approved" },
  { key: "A", name: "Source Serif" },
  { key: "B", name: "Brygada" },
  { key: "C", name: "Literata" },
  { key: "D", name: "Condensed" },
  { key: "E", name: "Barrel stencil" },
  { key: "F", name: "Stencil distillery" },
];

const params = () => new URLSearchParams(window.location.search);

function readKey(): string {
  const key = params().get("variant");
  return DIRECTIONS.some((d) => d.key === key) ? key! : "5";
}

function readType(): string {
  const type = params().get("type") ?? "";
  return TYPES.some((t) => t.key === type) ? type : "";
}

/** Read before the first paint, so a link opens in its theme. */
export function askedTheme(): Theme | null {
  const asked = params().get("theme");
  return asked === "dark" || asked === "light" ? asked : null;
}

function writeParam(name: string, value: string) {
  const next = params();
  if (value) next.set(name, value);
  else next.delete(name);
  window.history.replaceState(null, "", `?${next}`);
}

export function PrototypeSwitcher({ theme, onTheme }: { theme: Theme; onTheme: (next: Theme) => void }) {
  const [key, setKey] = useState(readKey);
  const [type, setType] = useState(readType);
  const [folded, setFolded] = useState(() => window.innerWidth < 900);
  const at = DIRECTIONS.findIndex((d) => d.key === key);

  useLayoutEffect(() => {
    document.documentElement.dataset.direction = key;
  }, [key]);
  useLayoutEffect(() => {
    if (type) document.documentElement.dataset.type = type;
    else delete document.documentElement.dataset.type;
  }, [type]);

  // Rows change height between directions, so hold the first bottle in view where it was.
  const hold = (change: () => void) => {
    const row = [...document.querySelectorAll<HTMLElement>("[id^='library-']")].find(
      (el) => el.getBoundingClientRect().top > 140,
    );
    const before = row?.getBoundingClientRect().top ?? 0;
    change();
    requestAnimationFrame(() => {
      if (row && window.scrollY > 0) window.scrollBy(0, row.getBoundingClientRect().top - before);
    });
  };
  const step = (by: number) => {
    const next = DIRECTIONS[(at + by + DIRECTIONS.length) % DIRECTIONS.length].key;
    hold(() => {
      writeParam("variant", next);
      setKey(next);
    });
  };
  const typeAt = TYPES.findIndex((t) => t.key === type);
  const stepType = () => {
    const next = TYPES[(typeAt + 1) % TYPES.length].key;
    hold(() => {
      writeParam("type", next);
      setType(next);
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
      else if (event.key.toLowerCase() === "f" && key === "5") stepType();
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
          {key === "5" ? (
            <button type="button" aria-label="Next font pairing" onClick={stepType}>
              Font {type || "now"}
              <small>{TYPES[typeAt].name}</small>
            </button>
          ) : null}
          <button type="button" onClick={flip}>
            {theme === "dark" ? "Dark" : "Light"}
          </button>
        </>
      )}
    </aside>
  );
}

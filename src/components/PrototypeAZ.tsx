// PROTOTYPE option 3 (mobile Library layouts): collapsible distillery headers and an A–Z scrubber.
import { useEffect, useRef, useState } from "react";
import type { DistilleryGroup } from "../lib/library";
import { originLabel } from "../lib/library";

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");

export function letterOf(name: string) {
  const c = name.trim().charAt(0).toUpperCase();
  return c >= "A" && c <= "Z" ? c : "#";
}

/** The region most of the distillery's bottles carry; a few distilleries have mixed regions in the data. */
function mainRegion(group: DistilleryGroup) {
  const counts = new Map<string, number>();
  for (const row of group.rows)
    for (const b of row.bottles) {
      const label = originLabel(b.region, b.country);
      counts.set(label, (counts.get(label) ?? 0) + 1);
    }
  return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "";
}

export function CollapsibleHead({
  group,
  open,
  onToggle,
}: {
  group: DistilleryGroup;
  open: boolean;
  onToggle: () => void;
}) {
  const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
  return (
    <header className="distillery-head proto-dhead" data-proto-head>
      <h2>
        <button type="button" aria-expanded={open} onClick={onToggle}>
          <span className="proto-dhead-main">
            <span className="proto-dhead-name">{group.distillery}</span>
            <span className="proto-dhead-meta">
              {plural(group.expressionCount, "expression")} · {plural(group.bottleCount, "bottle")} · {mainRegion(group)}
            </span>
          </span>
          <span className="proto-dhead-chev" aria-hidden="true">
            {open ? "▾" : "▸"}
          </span>
        </button>
      </h2>
    </header>
  );
}

/** Appears while the page scrolls; drag or tap down the right edge to jump to the first distillery at (or after) a letter. */
export function AZScrubber({ present }: { present: Set<string> }) {
  const [shown, setShown] = useState<string | null>(null);
  const [awake, setAwake] = useState(false);
  const dragging = useRef(false);
  const bar = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let timer = 0;
    const onScroll = () => {
      setAwake(true);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (!dragging.current) setAwake(false);
      }, 1500);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.clearTimeout(timer);
    };
  }, []);

  const release = () => {
    dragging.current = false;
    setShown(null);
    window.setTimeout(() => {
      if (!dragging.current) setAwake(false);
    }, 1500);
  };

  const jump = (clientY: number) => {
    const spans = [...(bar.current?.querySelectorAll<HTMLElement>("[data-az]") ?? [])];
    if (!spans.length) return;
    const centre = (el: HTMLElement) => {
      const r = el.getBoundingClientRect();
      return (r.top + r.bottom) / 2;
    };
    // The letter nearest the finger, so taps match what is drawn however the letters are spaced.
    const i = spans.reduce((best, el, k) => (Math.abs(centre(el) - clientY) < Math.abs(centre(spans[best]) - clientY) ? k : best), 0);
    const letter =
      LETTERS.slice(i).find((l) => present.has(l)) ?? LETTERS.slice(0, i).reverse().find((l) => present.has(l));
    if (!letter) return;
    setShown(letter);
    const section = document.querySelector(`[data-letter="${letter}"]`);
    if (!section) return;
    const head = document.querySelector(".library-head")?.getBoundingClientRect().height ?? 0;
    window.scrollTo({ top: section.getBoundingClientRect().top + window.scrollY - head - 4 });
  };

  return (
    <div
      ref={bar}
      className={awake ? "proto-az awake" : "proto-az"}
      aria-label="Jump to letter"
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        dragging.current = true;
        jump(event.clientY);
      }}
      onPointerMove={(event) => {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) jump(event.clientY);
      }}
      onPointerUp={release}
      onPointerCancel={release}
    >
      {LETTERS.map((l) => (
        <span key={l} data-az className={present.has(l) ? undefined : "empty"}>
          {l}
        </span>
      ))}
      {shown ? <span className="proto-az-bubble">{shown}</span> : null}
    </div>
  );
}

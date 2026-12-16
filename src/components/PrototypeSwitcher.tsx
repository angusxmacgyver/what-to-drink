// PROTOTYPE (mobile Library layouts). Throwaway: lives only on the prototype/mobile-library branch.
// Plan: variants of the phone Library, switched by ?variant= (and ?collapse=1), on the existing Library screen.
import { useEffect, useState } from "react";

export const VARIANTS = [
  { key: "current", name: "Current" },
  { key: "rows", name: "One-line rows" },
] as const;

export type VariantKey = (typeof VARIANTS)[number]["key"];

function readParams(): { variant: VariantKey; collapse: boolean } {
  const params = new URLSearchParams(window.location.search);
  const raw = params.get("variant");
  const variant = VARIANTS.find((v) => v.key === raw)?.key ?? VARIANTS[0].key;
  return { variant, collapse: params.get("collapse") === "1" };
}

function writeParams(next: { variant: VariantKey; collapse: boolean }) {
  const params = new URLSearchParams(window.location.search);
  params.set("variant", next.variant);
  if (next.collapse) params.set("collapse", "1");
  else params.delete("collapse");
  window.history.replaceState(null, "", `${window.location.pathname}?${params}`);
}

export function usePrototypeParams() {
  const [state, setState] = useState(readParams);
  const update = (next: { variant: VariantKey; collapse: boolean }) => {
    writeParams(next);
    setState(next);
  };
  return [state, update] as const;
}

/** Rows fully and partly visible between the sticky Library header and the Pick bar (or the screen bottom). */
function countVisible() {
  const headBottom = document.querySelector(".library-head")?.getBoundingClientRect().bottom ?? 0;
  const bar = document.querySelector(".applied-bar.on")?.getBoundingClientRect();
  const bottom = bar ? bar.top : window.innerHeight;
  let full = 0;
  let partial = 0;
  for (const el of document.querySelectorAll("[data-proto-bottle]")) {
    const r = el.getBoundingClientRect();
    if (r.bottom <= headBottom || r.top >= bottom || r.height === 0) continue;
    if (r.top >= headBottom && r.bottom <= bottom) full += 1;
    else partial += 1;
  }
  return { full, partial };
}

export function PrototypeSwitcher({
  variant,
  collapse,
  onChange,
}: {
  variant: VariantKey;
  collapse: boolean;
  onChange: (next: { variant: VariantKey; collapse: boolean }) => void;
}) {
  const [visible, setVisible] = useState({ full: 0, partial: 0 });
  const index = VARIANTS.findIndex((v) => v.key === variant);
  const step = (by: number) => {
    const next = VARIANTS[(index + by + VARIANTS.length) % VARIANTS.length];
    onChange({ variant: next.key, collapse });
  };

  useEffect(() => {
    let frame = 0;
    const measure = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => setVisible(countVisible()));
    };
    measure();
    window.addEventListener("scroll", measure, { passive: true });
    window.addEventListener("resize", measure);
    const timer = window.setInterval(measure, 500);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", measure);
      window.removeEventListener("resize", measure);
      window.clearInterval(timer);
    };
  }, [variant, collapse]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea, [contenteditable]")) return;
      if (event.key === "ArrowLeft") step(-1);
      if (event.key === "ArrowRight") step(1);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  });

  return (
    <div className="proto-switcher" role="group" aria-label="Prototype variant">
      <button type="button" aria-label="Previous variant" onClick={() => step(-1)}>
        ‹
      </button>
      <span>
        {index + 1}/{VARIANTS.length} {VARIANTS[index].name}
      </span>
      <button type="button" aria-label="Next variant" onClick={() => step(1)}>
        ›
      </button>
      <label>
        <input
          type="checkbox"
          checked={collapse}
          onChange={(event) => onChange({ variant, collapse: event.currentTarget.checked })}
        />
        A–Z
      </label>
      <span className="proto-count" title="Rows fully visible + partly visible">
        {visible.full}+{visible.partial}
      </span>
    </div>
  );
}
